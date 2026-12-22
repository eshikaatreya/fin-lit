// Non-destructive, idempotent pre-push migration helper:
// Safely migrates Transaction's global idempotencyKey unique index to a per-user composite
// unique index ("userId", "idempotencyKey") without requiring --accept-data-loss.

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.$executeRaw`
    DO $$
    BEGIN
      IF to_regclass('"Transaction"') IS NOT NULL THEN
        CREATE UNIQUE INDEX IF NOT EXISTS "Transaction_userId_idempotencyKey_key"
          ON "Transaction"("userId", "idempotencyKey");
        ALTER TABLE "Transaction"
          DROP CONSTRAINT IF EXISTS "Transaction_idempotencyKey_key";
        DROP INDEX IF EXISTS "Transaction_idempotencyKey_key";
      END IF;
    END
    $$;
  `;
  console.log("Verified Transaction(userId, idempotencyKey) composite unique index.");
}

main()
  .catch((err) => {
    console.error("Index migration warning:", err?.code || err?.name || "UNKNOWN");
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
