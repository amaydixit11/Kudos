import { PrismaClient } from '../src/generated/prisma';

const prisma = new PrismaClient();

async function main() {
  const phone = process.argv[2];
  
  if (!phone) {
    console.error('Usage: ts-node scripts/create-test-page.ts +1234567890');
    process.exit(1);
  }

  const account = await prisma.account.findUnique({
    where: { phone }
  });

  if (!account) {
    console.error('Account not found. Please register first via auth-service.');
    process.exit(1);
  }

  // Check if page already exists
  const existingPage = await prisma.page.findFirst({
    where: { accountId: account.id }
  });

  if (existingPage) {
    console.log('✅ Page already exists:', existingPage);
    return;
  }

  // Create page
  const page = await prisma.page.create({
    data: {
      accountId: account.id,
      username: `user_${account.id.substring(0, 8)}`,
      displayName: `User ${account.id.substring(0, 8)}`,
      bio: 'Test user',
      isPrimary: true,
      isActive: true,
    }
  });

  console.log('✅ Page created:', page);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());