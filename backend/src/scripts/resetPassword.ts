import { prisma } from '../prisma.js';
import { hashPassword } from '../utils/crypto.js';

async function main() {
  const username = process.argv[2];
  const password = process.argv[3];
  if (!username || !password) {
    throw new Error('Usage: npm run reset-password -- <username> <newPassword>');
  }
  const user = await prisma.user.findFirst({
    where: { OR: [{ username: username.toLowerCase() }, { email: username.toLowerCase() }] },
  });
  if (!user) throw new Error('User not found');
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(password), failedLoginCount: 0, lockedUntil: null },
  });
  await prisma.session.deleteMany({ where: { userId: user.id } });
  console.log(`Password updated for ${user.username}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
