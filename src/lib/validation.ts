// Fin-Lit Strict Server-Side Zod Validation Schemas (Audit Check 5.1, 2.2, 6.4)

import { z } from "zod";
import { NextResponse } from "next/server";

const COMMON_WEAK_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty123",
  "qwertyuiop",
  "iloveyou",
  "admin123",
  "welcome1",
  "welcome123",
  "letmein1",
  "finlit123",
  "changeme",
  "abc12345",
]);

const finiteNonNegAmount = z.coerce
  .number()
  .finite("Amount must be a finite number.")
  .min(0, "Amount cannot be negative.")
  .max(1_000_000_000, "Amount exceeds maximum allowed limit.");

const finitePositiveAmount = z.coerce
  .number()
  .finite("Amount must be a finite number.")
  .positive("Amount must be greater than zero.")
  .max(1_000_000_000, "Amount exceeds maximum allowed limit.");

const validDateString = z
  .string()
  .trim()
  .refine((val) => {
    const d = new Date(val);
    return !Number.isNaN(d.getTime()) && d.getFullYear() >= 1970 && d.getFullYear() <= 2100;
  }, "Invalid date value.");

const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long.")
  .max(72, "Password cannot exceed 72 characters.")
  .refine((p) => Buffer.byteLength(p, "utf8") <= 72, "Password cannot exceed 72 bytes.")
  .refine(
    (p) => !COMMON_WEAK_PASSWORDS.has(p.toLowerCase()),
    "This password is too common. Please choose a stronger password."
  );

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email address.")
  .max(254, "Email address is too long.");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required.").max(72, "Password is too long."),
  turnstileToken: z.string().max(4096).optional(),
  website: z.string().max(200).optional(), // Honeypot
});

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80, "Full name must be at most 80 characters."),
  email: emailSchema,
  password: strongPasswordSchema,
  acceptedTerms: z.boolean().optional(),
  isAdultConfirmed: z.boolean().optional(),
  turnstileToken: z.string().max(4096).optional(),
  website: z.string().max(200).optional(), // Honeypot
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
  turnstileToken: z.string().max(4096).optional(),
  website: z.string().max(200).optional(),
});

export const resetPasswordSchema = z
  .object({
    token: z
      .string()
      .trim()
      .regex(/^[a-f0-9]{64}$/i, "Invalid reset token format."),
    newPassword: strongPasswordSchema.optional(),
    password: strongPasswordSchema.optional(),
  })
  .refine((d) => Boolean(d.newPassword || d.password), {
    message: "New password is required.",
  });

export const verifyEmailTokenSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(/^[a-f0-9]{64}$/i, "Invalid verification token format."),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required.").max(72),
  newPassword: strongPasswordSchema,
  twoFactorCode: z.string().trim().max(20).optional(),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Password is required to delete your account.").max(72),
  confirmation: z.literal("DELETE", {
    message: 'Please type "DELETE" to confirm account deletion.',
  }).optional(),
  twoFactorCode: z.string().trim().max(20).optional(),
});

export const twoFactorSetupSchema = z.object({
  password: z.string().min(1, "Current password is required.").max(72),
});

export const twoFactorVerifySchema = z.object({
  code: z
    .string()
    .trim()
    .min(6, "Enter your 6-digit authenticator code or recovery code.")
    .max(20, "Invalid code length."),
  mode: z.enum(["login", "enable"]).optional(),
});

export const twoFactorDisableSchema = z.object({
  password: z.string().min(1, "Current password is required.").max(72),
  code: z.string().trim().min(6, "Enter your 6-digit code or backup code.").max(20),
});

export const PAYMENT_METHOD_ENUM = z.enum([
  "UPI",
  "CASH",
  "DEBIT_CARD",
  "CREDIT_CARD",
  "NET_BANKING",
  "BANK_TRANSFER",
  "OTHER",
]);

export const TRANSACTION_TYPE_ENUM = z.enum(["EXPENSE", "INCOME", "TRANSFER"]);

export const transactionCreateSchema = z
  .object({
    amount: finitePositiveAmount,
    type: TRANSACTION_TYPE_ENUM.default("EXPENSE"),
    date: validDateString.optional(),
    merchant: z.string().trim().max(120).optional().default(""),
    description: z.string().trim().max(300).optional().nullable(),
    categoryId: z.string().trim().min(1).max(100).optional().nullable(),
    categoryName: z.string().trim().min(1).max(80).optional().nullable(),
    paymentMethod: PAYMENT_METHOD_ENUM.default("UPI"),
    paymentSourceId: z.string().trim().max(100).optional().nullable(),
    notes: z.string().trim().max(500).optional().nullable(),
    isRecurring: z.boolean().optional().default(false),
    userConfirmedCategory: z.boolean().optional().default(true),
  })
  .refine((d) => Boolean(d.categoryId || d.categoryName), {
    message: "Category is required.",
    path: ["categoryName"],
  });

export const transactionUpdateSchema = z.object({
  id: z.string().uuid("Invalid transaction ID."),
  amount: finitePositiveAmount.optional(),
  type: TRANSACTION_TYPE_ENUM.optional(),
  date: validDateString.optional(),
  merchant: z.string().trim().max(120).optional(),
  description: z.string().trim().max(300).optional().nullable(),
  categoryId: z.string().trim().min(1).max(100).optional(),
  categoryName: z.string().trim().max(80).optional(),
  paymentMethod: PAYMENT_METHOD_ENUM.optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const importCsvSchema = z.object({
  csvContent: z
    .string()
    .min(10, "CSV content is too short.")
    .max(512_000, "CSV payload exceeds the 512 KB limit."),
  filename: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[\w.\-\s()]+$/, "Filename contains unsupported characters.")
    .optional()
    .default("statement_import.csv"),
});

export const monthRegexSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must be in YYYY-MM format.");

export const budgetUpsertSchema = z.object({
  month: monthRegexSchema.optional(),
  totalIncome: finiteNonNegAmount.optional(),
  savingsTarget: finiteNonNegAmount.optional(),
  allocations: z
    .array(
      z.object({
        categoryId: z.string().trim().min(1).max(100),
        allocatedAmount: finiteNonNegAmount,
        alertThreshold: z.coerce.number().finite().min(1).max(100).optional(),
      })
    )
    .max(50, "Too many budget allocations.")
    .optional(),
});

export const aiBudgetRecommendSchema = z.object({
  totalIncome: finiteNonNegAmount.optional(),
  savingsTarget: finiteNonNegAmount.optional(),
});

export const reallocateSchema = z
  .object({
    fromCategoryId: z.string().trim().min(1).max(100),
    toCategoryId: z.string().trim().min(1).max(100),
    amount: finitePositiveAmount,
    reason: z.string().trim().max(300).optional(),
    recommendationId: z.string().uuid().optional().nullable(),
  })
  .refine((d) => d.fromCategoryId !== d.toCategoryId, {
    message: "Source and destination categories must be different.",
  });

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(1, "Category name is required.").max(60),
  icon: z.string().trim().min(1).max(40).optional().default("MoreHorizontal"),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a 6-digit hex code.")
    .optional()
    .default("#64748B"),
  type: z.enum(["EXPENSE", "INCOME"]).optional().default("EXPENSE"),
  allocatedAmount: finiteNonNegAmount.optional().default(0),
  initialAllocation: finiteNonNegAmount.optional(),
});

export const categoryUpdateSchema = z.object({
  id: z.string().uuid("Invalid category ID."),
  name: z.string().trim().min(1).max(60).optional(),
  icon: z.string().trim().min(1).max(40).optional(),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a 6-digit hex code.")
    .optional(),
});

export const subscriptionCreateSchema = z.object({
  name: z.string().trim().min(1, "Subscription name is required.").max(100),
  amount: finitePositiveAmount,
  billingCycle: z.enum(["MONTHLY", "ANNUAL", "QUARTERLY"]).optional().default("MONTHLY"),
  nextBillingDate: validDateString.optional(),
  paymentMethod: PAYMENT_METHOD_ENUM.optional().default("UPI"),
  categoryId: z.string().trim().min(1).max(100).optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const subscriptionUpdateSchema = z.object({
  id: z.string().uuid("Invalid subscription ID."),
  name: z.string().trim().min(1).max(100).optional(),
  status: z.enum(["ACTIVE", "PAUSED", "CANCELLED"]).optional(),
  amount: finitePositiveAmount.optional(),
  billingCycle: z.enum(["MONTHLY", "ANNUAL", "QUARTERLY"]).optional(),
  nextBillingDate: validDateString.optional(),
  paymentMethod: PAYMENT_METHOD_ENUM.optional(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const savingsGoalCreateSchema = z.object({
  name: z.string().trim().min(1, "Goal name is required.").max(100),
  targetAmount: finitePositiveAmount,
  currentAmount: finiteNonNegAmount.optional().default(0),
  deadline: validDateString.optional().nullable(),
  category: z
    .enum(["EMERGENCY", "GADGETS", "TRAVEL", "EDUCATION", "INVESTMENTS", "SHOPPING", "OTHER"])
    .optional()
    .default("OTHER"),
  icon: z.string().trim().max(40).optional().default("Target"),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
    .default("#10B981"),
});

export const savingsGoalUpdateSchema = z.object({
  id: z.string().uuid("Invalid savings goal ID."),
  name: z.string().trim().min(1).max(100).optional(),
  targetAmount: finitePositiveAmount.optional(),
  currentAmount: finiteNonNegAmount.optional(),
  addAmount: finitePositiveAmount.optional(),
  deadline: validDateString.optional().nullable(),
  category: z
    .enum(["EMERGENCY", "GADGETS", "TRAVEL", "EDUCATION", "INVESTMENTS", "SHOPPING", "OTHER"])
    .optional(),
  status: z.enum(["IN_PROGRESS", "COMPLETED", "PAUSED"]).optional(),
});

export const settingsUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  age: z.coerce.number().int().min(13).max(120).optional().nullable(),
  mobileNumber: z
    .string()
    .trim()
    .max(20)
    .regex(/^[+\d\s\-()]*$/, "Invalid phone number characters.")
    .optional()
    .nullable(),
  currency: z.enum(["INR", "USD", "EUR", "GBP"]).optional(),
  financialExperience: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional().nullable(),
  occupationType: z.enum(["STUDENT", "WORKING_PROFESSIONAL"]).optional(),
  monthlyIncome: finiteNonNegAmount.optional(),
  monthlySavingsTarget: finiteNonNegAmount.optional(),
  riskTolerance: z.enum(["CONSERVATIVE", "MODERATE", "AGGRESSIVE"]).optional(),
  aiConsentGiven: z.boolean().optional(),
});

export const onboardingSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  age: z.union([z.coerce.number().int().min(13).max(120), z.literal(""), z.null()]).optional(),
  mobileNumber: z
    .string()
    .trim()
    .max(20)
    .regex(/^[+\d\s\-()]*$/)
    .optional()
    .nullable(),
  currency: z.enum(["INR", "USD", "EUR", "GBP"]).optional().default("INR"),
  financialExperience: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional().default("BEGINNER"),
  occupationType: z.enum(["STUDENT", "WORKING_PROFESSIONAL"]).default("WORKING_PROFESSIONAL"),
  monthlyIncome: finitePositiveAmount,
  additionalIncome: finiteNonNegAmount.optional().default(0),
  salaryFrequency: z.enum(["WEEKLY", "BIWEEKLY", "MONTHLY"]).optional().default("MONTHLY"),
  occupationDetails: z.record(z.string(), z.unknown()).optional().default({}),
  detailsJson: z.record(z.string(), z.unknown()).optional(),
  savingsTargetType: z.enum(["FIXED", "PERCENTAGE", "FLEXIBLE"]).optional().default("PERCENTAGE"),
  savingsPercentage: z.coerce.number().finite().min(0).max(95).optional().default(20),
  monthlySavingsTarget: z.union([finiteNonNegAmount, z.literal(""), z.null()]).optional(),
  aiConsentGiven: z.boolean().optional().default(false),
  commitments: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        amount: finitePositiveAmount,
        frequency: z.enum(["WEEKLY", "MONTHLY", "ANNUAL"]).optional(),
        recurrence: z.enum(["WEEKLY", "MONTHLY", "ANNUAL"]).optional().default("MONTHLY"),
        billingDay: z.coerce.number().int().min(1).max(31).optional().default(5),
      })
    )
    .max(30)
    .optional()
    .default([]),
  savingsGoals: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        targetAmount: finitePositiveAmount,
        currentAmount: finiteNonNegAmount.optional().default(0),
        category: z
          .enum(["EMERGENCY", "GADGETS", "TRAVEL", "EDUCATION", "INVESTMENTS", "SHOPPING", "OTHER"])
          .optional()
          .default("OTHER"),
        icon: z.string().trim().max(40).optional(),
        color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      })
    )
    .max(20)
    .optional()
    .default([]),
  budgetPreference: z.enum(["AI_RECOMMENDED", "MANUAL"]).optional().default("MANUAL"),
  useAIRecommendation: z.boolean().optional().default(false),
  customAllocations: z.record(z.string(), finiteNonNegAmount).optional().default({}),
  manualAllocations: z.record(z.string(), finiteNonNegAmount).optional().default({}),
});

export const notificationUpdateSchema = z.object({
  id: z.string().uuid("Invalid notification ID.").optional(),
  markAllRead: z.boolean().optional(),
});

export const feedbackSchema = z.object({
  recommendationId: z.string().uuid("Invalid recommendation ID.").optional().nullable(),
  rating: z.enum(["THUMBS_UP", "THUMBS_DOWN"]).optional(),
  action: z.enum(["ACCEPT", "REJECT", "ACCEPTED", "REJECTED"]).optional(),
  comment: z.string().trim().max(400).optional().nullable(),
});

export const aiChatSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Please enter a message.")
    .max(1500, "Message must be 1,500 characters or fewer."),
  chatHistory: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1500),
      })
    )
    .max(20, "Chat history is too long.")
    .optional()
    .default([]),
});

export const aiAffordabilitySchema = z.object({
  amount: finitePositiveAmount,
  categoryName: z.string().trim().max(80).optional(),
  itemName: z.string().trim().max(120).optional(),
});

export const aiCategorizeSchema = z.object({
  merchant: z.string().trim().min(1, "Merchant is required.").max(120),
  description: z.string().trim().max(300).optional().default(""),
  amount: finiteNonNegAmount.optional().default(0),
});

export function validationErrorResponse(error: z.ZodError): NextResponse {
  const first = error.issues[0];
  return NextResponse.json(
    {
      error: first?.message || "Invalid request input.",
      details: error.issues.slice(0, 5).map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    },
    { status: 400 }
  );
}
