import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Synchronized identically with src/lib/constants.ts DEFAULT_CATEGORIES
const SYSTEM_CATEGORIES = [
  { name: "Food & Dining", icon: "Utensils", color: "#F97316", type: "EXPENSE" },
  { name: "Groceries", icon: "ShoppingCart", color: "#10B981", type: "EXPENSE" },
  { name: "Transportation", icon: "Car", color: "#3B82F6", type: "EXPENSE" },
  { name: "Shopping & Clothing", icon: "ShoppingBag", color: "#EC4899", type: "EXPENSE" },
  { name: "Entertainment", icon: "Film", color: "#8B5CF6", type: "EXPENSE" },
  { name: "Education", icon: "GraduationCap", color: "#06B6D4", type: "EXPENSE" },
  { name: "Health & Fitness", icon: "HeartPulse", color: "#EF4444", type: "EXPENSE" },
  { name: "Personal Care", icon: "Sparkles", color: "#F59E0B", type: "EXPENSE" },
  { name: "Bills & Utilities", icon: "Zap", color: "#6366F1", type: "EXPENSE" },
  { name: "Subscriptions", icon: "CalendarCheck", color: "#14B8A6", type: "EXPENSE" },
  { name: "Travel", icon: "Plane", color: "#0EA5E9", type: "EXPENSE" },
  { name: "Miscellaneous", icon: "MoreHorizontal", color: "#64748B", type: "EXPENSE" },
];

async function main() {
  console.log("Seeding Fin-Lit system default categories...");

  let created = 0;
  for (const cat of SYSTEM_CATEGORIES) {
    const existing = await prisma.transactionCategory.findFirst({
      where: { name: cat.name, isSystemDefault: true },
    });

    if (!existing) {
      await prisma.transactionCategory.create({
        data: {
          ...cat,
          isSystemDefault: true,
          userId: null,
        },
      });
      created++;
    }
  }

  console.log(`Done. ${created} new system categories created (${SYSTEM_CATEGORIES.length} total).`);
}

main()
  .catch((e) => {
    console.error("Error seeding categories:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
