import nodemailer from 'nodemailer';
import type { NotificationType } from '@prisma/client';
import { prisma } from '../prisma.js';
import { config } from '../config.js';

export async function notifyUsers(input: {
  userIds: string[];
  type: NotificationType;
  title: string;
  body: string;
  linkPath?: string;
}) {
  if (input.userIds.length === 0) return;
  await prisma.notification.createMany({
    data: input.userIds.map((userId) => ({
      userId,
      type: input.type,
      title: input.title,
      body: input.body,
      linkPath: input.linkPath,
    })),
  });

  if (!config.smtp.host) return;
  const users = await prisma.user.findMany({
    where: { id: { in: input.userIds } },
    select: { email: true, displayName: true },
  });
  const transporter = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
  });
  for (const user of users) {
    await transporter.sendMail({
      from: config.smtp.from || config.smtp.user,
      to: user.email,
      subject: input.title,
      text: `${user.displayName},\n\n${input.body}\n\nOpen the joint savings app to review the details.`,
    });
  }
}

export async function notifyOtherParty(actorId: string, payload: Omit<Parameters<typeof notifyUsers>[0], 'userIds'>) {
  const others = await prisma.user.findMany({
    where: { id: { not: actorId }, isActive: true },
    select: { id: true },
  });
  await notifyUsers({ ...payload, userIds: others.map((user) => user.id) });
}

export async function notifyAllActive(payload: Omit<Parameters<typeof notifyUsers>[0], 'userIds'>) {
  const users = await prisma.user.findMany({ where: { isActive: true }, select: { id: true } });
  await notifyUsers({ ...payload, userIds: users.map((user) => user.id) });
}
