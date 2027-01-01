import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import { config, ROOT_DIR } from './config.js';
import { prisma } from './prisma.js';
import { loadSession, requireCsrf } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/error.js';
import authRoutes from './routes/auth.js';
import depositRoutes from './routes/deposits.js';
import withdrawalRoutes from './routes/withdrawals.js';
import financeRoutes from './routes/finance.js';
import goalRoutes from './routes/goals.js';
import miscRoutes from './routes/misc.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(compression());
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );
  app.use(
    cors({
      origin: config.isProd ? config.appUrl : true,
      credentials: true,
    }),
  );

  const frontendDist = path.join(ROOT_DIR, 'frontend', 'dist');
  if (fs.existsSync(frontendDist)) {
    app.use(
      '/assets',
      express.static(path.join(frontendDist, 'assets'), {
        immutable: true,
        maxAge: '365d',
        fallthrough: true,
      }),
    );
    app.use(
      express.static(frontendDist, {
        index: false,
        maxAge: 0,
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-store');
          }
        },
      }),
    );
  }

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(loadSession);
  app.use(requireCsrf);

  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        ok: true,
        service: 'zy-icy-joint-savings',
        db: true,
        uptimeSec: Math.round(process.uptime()),
      });
    } catch (error) {
      console.error('Health check failed', error);
      res.status(503).json({ ok: false, service: 'zy-icy-joint-savings', db: false });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/deposits', depositRoutes);
  app.use('/api/withdrawals', withdrawalRoutes);
  app.use('/api/goals', goalRoutes);
  app.use('/api', financeRoutes);
  app.use('/api', miscRoutes);

  if (fs.existsSync(frontendDist)) {
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  app.use('/api', notFound);
  app.use(errorHandler);
  return app;
}
