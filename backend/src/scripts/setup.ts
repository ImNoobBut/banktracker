import { provisionUsers } from '../routes/auth.js';
import { prisma } from '../prisma.js';
import { AppError } from '../utils/http.js';

async function main() {
  const zyEmail = process.env.ZY_EMAIL;
  const zyUsername = process.env.ZY_USERNAME;
  const zyPassword = process.env.ZY_PASSWORD;
  const icyEmail = process.env.ICY_EMAIL;
  const icyUsername = process.env.ICY_USERNAME;
  const icyPassword = process.env.ICY_PASSWORD;
  if (!zyEmail || !zyUsername || !zyPassword || !icyEmail || !icyUsername || !icyPassword) {
    throw new Error('Set ZY_* and ICY_* credentials in .env before running setup.');
  }
  try {
    const result = await provisionUsers({
      zyEmail,
      zyUsername,
      zyPassword,
      icyEmail,
      icyUsername,
      icyPassword,
    });
    console.log('Provisioned users:', result.zy.username, result.icy.username);
  } catch (error) {
    if (error instanceof AppError && error.status === 409) {
      console.log('Accounts have already been provisioned.');
      return;
    }
    throw error;
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
