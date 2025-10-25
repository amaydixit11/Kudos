// CLI Script to check username availability

import { PrismaClient } from '../src/generated/prisma';
import { isReservedUsername } from '../src/utils/validation';

const prisma = new PrismaClient();

async function checkUsername(username: string) {
  console.log(`\n🔍 Checking username: "${username}"\n`);

  // Normalize
  const normalized = username.toLowerCase();
  console.log(`📝 Normalized: "${normalized}"`);

  // Check format
  const formatValid = /^[a-z0-9_]{3,30}$/.test(normalized);
  console.log(`✓ Format valid: ${formatValid ? '✅' : '❌'}`);

  if (!formatValid) {
    console.log('   → Must be 3-30 characters, lowercase letters, numbers, and underscores only\n');
    return;
  }

  // Check if reserved
  const reserved = isReservedUsername(normalized);
  console.log(`✓ Reserved: ${reserved ? '❌ Yes' : '✅ No'}`);

  if (reserved) {
    console.log('   → This username is reserved for system use\n');
    return;
  }

  // Check database
  const existing = await prisma.page.findUnique({
    where: { username: normalized },
    select: {
      username: true,
      displayName: true,
      createdAt: true,
    }
  });

  if (existing) {
    console.log(`✓ Available: ❌ Taken`);
    console.log(`   → Registered by: ${existing.displayName}`);
    console.log(`   → Since: ${existing.createdAt.toLocaleDateString()}\n`);
  } else {
    console.log(`✓ Available: ✅ Yes\n`);
  }
}

// Main
const username = process.argv[2];

if (!username) {
  console.error('Usage: npm run check-username <username>');
  process.exit(1);
}

checkUsername(username)
  .catch(console.error)
  .finally(() => prisma.$disconnect());