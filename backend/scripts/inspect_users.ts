import { prisma } from '../src/config/database.js';

async function main() {
  const users = await prisma.user.findMany({
    include: {
      roles: {
        include: { role: true }
      }
    }
  });

  console.log('Total users:', users.length);
  for (const u of users) {
    console.log(`- ${u.email} (${u.displayName}): roles=[${u.roles.map(r => r.role.name).join(', ')}]`);
  }
  await prisma.$disconnect();
}

main().catch(console.error);
