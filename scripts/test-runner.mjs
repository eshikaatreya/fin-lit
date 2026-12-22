// Fin-Lit Comprehensive Automated Test Suite
// Complies with Master Specification Section 19 & Pre-Launch Security Audit
// Run with: npm test (npx tsx scripts/test-runner.mjs)

import { calculateFinancialSummary } from "../src/lib/financial-engine/calculator.ts";
import { findBestReallocation } from "../src/lib/financial-engine/reallocator.ts";
import { evaluateAffordability } from "../src/lib/financial-engine/affordability.ts";
import { predictTransactionCategory } from "../src/lib/ai/categorizer.ts";
import {
  generateIdempotencyKey,
  parseBankStatementCSV,
} from "../src/lib/passbook/statement-importer.ts";
import {
  aiChatSchema,
  budgetUpsertSchema,
  reallocateSchema,
  registerSchema,
  transactionCreateSchema,
  transactionUpdateSchema,
} from "../src/lib/validation.ts";
import {
  assertSameOrigin,
  escapeHtml,
  getTrustedClientIp,
  neutralizeCsvCell,
  sanitizeFilename,
  validateSafeRedirectPath,
} from "../src/lib/security.ts";
import {
  buildOtpAuthUri,
  consumeBackupCode,
  decryptTotpSecret,
  encryptTotpSecret,
  generateBackupCodes,
  generateTotpCode,
  generateTotpSecret,
  verifyTotpCode,
} from "../src/lib/totp.ts";
import { getAppBaseUrl } from "../src/lib/email.ts";
import {
  signMfaPendingToken,
  signSessionToken,
  verifyMfaPendingToken,
  verifySessionToken,
} from "../src/lib/session.ts";
import {
  computeHistoryBackedAiAllocations,
  getAiBudgetEligibility,
} from "../src/lib/financial-engine/ai-budget.ts";

let testsPassed = 0;
let testsFailed = 0;

function assert(condition, testName) {
  if (condition) {
    console.log(`  ✅ PASS: ${testName}`);
    testsPassed++;
  } else {
    console.error(`  ❌ FAIL: ${testName}`);
    testsFailed++;
  }
}

function assertEqual(actual, expected, testName) {
  if (actual === expected) {
    console.log(`  ✅ PASS: ${testName} (expected: ${expected}, got: ${actual})`);
    testsPassed++;
  } else {
    console.error(`  ❌ FAIL: ${testName} (expected: ${expected}, got: ${actual})`);
    testsFailed++;
  }
}

function mockRequest(method, headersObj = {}) {
  const map = new Map(
    Object.entries(headersObj).map(([k, v]) => [k.toLowerCase(), v])
  );
  return {
    method,
    headers: {
      get: (name) => map.get(name.toLowerCase()) ?? null,
    },
  };
}

async function runAllSuites() {
  console.log("\n=======================================================");
  console.log("🧪 RUNNING FIN-LIT AUTOMATED QUALITY ASSURANCE SUITE");
  console.log("=======================================================\n");

  // ---------------------------------------------------------------------
  // TEST SUITE 1: Deterministic Financial Calculation Engine
  // ---------------------------------------------------------------------
  console.log("📊 SUITE 1: Financial Calculation Engine (Spec Section 16)");

  const testDate = new Date("2026-11-15T12:00:00Z"); // Day 15 of 30
  const sampleSummary = calculateFinancialSummary({
    totalMonthlyIncome: 80000,
    savingsTarget: 20000,
    fixedRecurringExpenses: 25000,
    asOfDate: testDate,
    transactions: [
      { id: "1", amount: 1500, type: "EXPENSE", date: "2026-11-05", categoryId: "food", status: "COMPLETED" },
      { id: "2", amount: 3500, type: "EXPENSE", date: "2026-11-10", categoryId: "food", status: "COMPLETED" },
      { id: "3", amount: 2000, type: "EXPENSE", date: "2026-11-12", categoryId: "shopping", status: "COMPLETED" },
      { id: "4", amount: 1200, type: "EXPENSE", date: "2026-11-13", categoryId: "food", status: "REVERSED" },
      { id: "5", amount: 5000, type: "TRANSFER", date: "2026-11-14", categoryId: "savings", status: "COMPLETED" },
    ],
    allocations: [
      { categoryId: "food", categoryName: "Food & Dining", allocatedAmount: 10000 },
      { categoryId: "shopping", categoryName: "Shopping & Clothing", allocatedAmount: 8000 },
      { categoryId: "entertainment", categoryName: "Entertainment", allocatedAmount: 5000 },
    ],
  });

  assertEqual(sampleSummary.totalIncome, 80000, "Calculates exact total income");
  assertEqual(sampleSummary.totalExpenditure, 7000, "Calculates total expenditure excluding reversals and transfers");
  assertEqual(sampleSummary.discretionaryBudgetAvailable, 35000, "Discretionary budget = Income - SavingsTarget - FixedExpenses");
  assertEqual(sampleSummary.monthlyActualSavings, 73000, "Calculates monthly actual savings (Income - Expenditure)");
  assertEqual(sampleSummary.daysPassed, 15, "Correctly computes days elapsed");
  assertEqual(sampleSummary.daysRemaining, 15, "Correctly computes days remaining");
  assertEqual(sampleSummary.spendingVelocity, 466.67, "Calculates accurate daily spending velocity");

  const foodMetric = sampleSummary.categoryMetrics.find((c) => c.categoryId === "food");
  assert(foodMetric !== undefined, "Finds food category metric");
  assertEqual(foodMetric.spentAmount, 5000, "Accurate category spent amount");
  assertEqual(foodMetric.remainingAmount, 5000, "Accurate category remaining amount");
  assertEqual(foodMetric.percentageConsumed, 50, "Accurate percentage consumed");

  // ---------------------------------------------------------------------
  // TEST SUITE 2: Intelligent Budget Reallocation Engine (Spec Section 6.D)
  // ---------------------------------------------------------------------
  console.log("\n🔄 SUITE 2: Budget Reallocation Engine (Spec Section 6.D)");

  const deficitCategories = [
    {
      categoryId: "dining",
      categoryName: "Food & Dining",
      allocatedAmount: 6000,
      spentAmount: 5800,
      remainingAmount: 200,
      percentageConsumed: 96.67,
      dailyVelocity: 386.67,
      projectedMonthEndSpend: 11600,
      variance: -5600,
      status: "EXCEEDED",
      surplusOrDeficit: -5600,
    },
    {
      categoryId: "ent",
      categoryName: "Entertainment",
      allocatedAmount: 5000,
      spentAmount: 800,
      remainingAmount: 4200,
      percentageConsumed: 16,
      dailyVelocity: 53.33,
      projectedMonthEndSpend: 1600,
      variance: 3400,
      status: "HEALTHY",
      surplusOrDeficit: 3400,
    },
  ];

  const reallocationSuggestion = findBestReallocation(deficitCategories, 15);
  assert(reallocationSuggestion !== null, "Generates reallocation proposal when imbalance exists");
  assertEqual(reallocationSuggestion.fromCategoryName, "Entertainment", "Selects category with verified surplus as donor");
  assertEqual(reallocationSuggestion.toCategoryName, "Food & Dining", "Selects high-velocity deficit category as recipient");
  assert(reallocationSuggestion.recommendedAmount > 0, "Proposes positive transfer amount");
  assert(reallocationSuggestion.canAffordTransfer === true, "Verifies donor can afford transfer without running into deficit");

  // ---------------------------------------------------------------------
  // TEST SUITE 3: Affordability Engine (Spec Section 6.F)
  // ---------------------------------------------------------------------
  console.log("\n💰 SUITE 3: Affordability Engine (Spec Section 6.F)");

  const smallAfford = evaluateAffordability(500, sampleSummary);
  assertEqual(smallAfford.verdict, "EASILY_AFFORDABLE", "Small purchase evaluates as EASILY_AFFORDABLE");
  assert(smallAfford.isAffordable === true, "isAffordable flag is true");

  const excessiveAfford = evaluateAffordability(150000, sampleSummary);
  assertEqual(excessiveAfford.verdict, "UNAFFORDABLE", "Purchase exceeding total available budget evaluates as UNAFFORDABLE");
  assert(excessiveAfford.isAffordable === false, "isAffordable flag is false");

  // ---------------------------------------------------------------------
  // TEST SUITE 4: Indian Merchant Knowledge Base & Auto-Categorization
  // ---------------------------------------------------------------------
  console.log("\n🧠 SUITE 4: AI Auto-Categorization (Spec Section 4)");

  assertEqual(predictTransactionCategory("Swiggy", "Dinner bowl").suggestedCategory, "Food & Dining", "Identifies Swiggy as Food & Dining");
  assertEqual(predictTransactionCategory("Zepto", "Grocery order").suggestedCategory, "Groceries", "Identifies Zepto as Groceries");
  assertEqual(predictTransactionCategory("Uber India", "Cab ride to Koramangala").suggestedCategory, "Transportation", "Identifies Uber as Transportation");
  assertEqual(predictTransactionCategory("Cult.fit", "Gym fitness membership").suggestedCategory, "Health & Fitness", "Identifies Cult.fit as Health & Fitness");
  assertEqual(predictTransactionCategory("Netflix", "Monthly streaming auto-debit").suggestedCategory, "Subscriptions", "Identifies Netflix as Subscriptions");

  // ---------------------------------------------------------------------
  // TEST SUITE 5: Statement Importer & SHA-256 Deduplication (Spec Section 5)
  // ---------------------------------------------------------------------
  console.log("\n📄 SUITE 5: Statement Importer & Deduplication (Spec Section 5)");

  const sampleCSV = `Date,Narration,Debit,Credit,RefNo
2026-11-04,UPI/SWIGGY/412891,450.00,,UPI123456
2026-11-05,UPI/BLINKIT/987654,620.00,,UPI987654
2026-11-06,SALARY CREDIT,,85000.00,SAL202611
`;

  const importResult1 = parseBankStatementCSV(sampleCSV, "user_1");
  assertEqual(importResult1.validRows.length, 3, "Parses 3 valid rows from statement CSV");
  assertEqual(importResult1.duplicatesCount, 0, "Initial import has zero duplicates");

  const existingKeys = new Set(importResult1.validRows.map((r) => r.idempotencyKey));
  const importResult2 = parseBankStatementCSV(sampleCSV, "user_1", existingKeys);
  assertEqual(importResult2.validRows.length, 0, "Prevents duplicate rows on subsequent import");
  assertEqual(importResult2.duplicatesCount, 3, "Correctly flags all 3 rows as duplicates");

  // ---------------------------------------------------------------------
  // TEST SUITE 6: Security & Hardening Verification (Pre-Launch Audit)
  // ---------------------------------------------------------------------
  console.log("\n🛡️  SUITE 6: Security & Hardening Verification");

  // 6A. Zod schema input validation (Checks 5.1, 2.2)
  assert(!transactionCreateSchema.safeParse({ amount: Infinity, categoryName: "Food & Dining" }).success, "Rejects Infinity transaction amount");
  assert(!transactionCreateSchema.safeParse({ amount: -250, categoryName: "Food & Dining" }).success, "Rejects negative transaction amount");
  assert(!transactionCreateSchema.safeParse({ amount: 250, categoryName: "Food & Dining", date: "not-a-date" }).success, "Rejects invalid transaction date");
  assert(!transactionCreateSchema.safeParse({ amount: 250, merchant: "Swiggy" }).success, "Rejects transaction without mandatory Category");
  assert(transactionCreateSchema.safeParse({ amount: 250, categoryName: "Food & Dining" }).success, "Accepts transaction with mandatory Category and optional Merchant omitted");
  assert(transactionCreateSchema.safeParse({ amount: 500, categoryName: "Bills & Utilities", merchant: "HDFC", paymentMethod: "NET_BANKING" }).success, "Accepts NET_BANKING payment method");
  assert(!transactionUpdateSchema.safeParse({ id: "not-a-uuid", amount: 100 }).success, "Rejects non-UUID transaction update ID");
  assert(!budgetUpsertSchema.safeParse({ month: "2026-99", totalIncome: 50000 }).success, "Rejects invalid budget month format");
  assert(!budgetUpsertSchema.safeParse({ totalIncome: -1000 }).success, "Rejects negative monthly income");
  assert(!reallocateSchema.safeParse({ fromCategoryId: "cat-1", toCategoryId: "cat-1", amount: 500 }).success, "Rejects self-to-self budget reallocation");
  assert(!registerSchema.safeParse({ fullName: "Test User", email: "a@b.com", password: "password123" }).success, "Rejects common weak password");
  assert(!registerSchema.safeParse({ fullName: "Test User", email: "a@b.com", password: "A".repeat(73) }).success, "Rejects password exceeding 72 bytes");
  assert(
    !aiChatSchema.safeParse({
      message: "Hello",
      chatHistory: Array.from({ length: 25 }, () => ({ role: "user", content: "hi" })),
    }).success,
    "Rejects oversized AI chat history"
  );

  // 6B. XSS, CSV Formula, Filename & Redirect Sanitization (Checks 5.2, 5.5)
  assertEqual(escapeHtml(`<script>alert("x")</script>`), "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;", "Escapes HTML special characters for emails");
  assertEqual(neutralizeCsvCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0", "Neutralizes CSV formula injection payload");
  assertEqual(sanitizeFilename(`foo";\r\nbar.json`), "foo_bar_json", "Sanitizes Content-Disposition filename");
  assertEqual(validateSafeRedirectPath("//evil.example/steal"), "/", "Blocks protocol-relative open redirect");
  assertEqual(validateSafeRedirectPath("https://evil.example"), "/", "Blocks absolute external open redirect");
  assertEqual(validateSafeRedirectPath("/budgets"), "/budgets", "Allows safe relative internal redirect");

  // 6C. SHA-256 Per-User Idempotency & Malformed CSV Safety (Checks 4.2, 5.2, 5.3)
  const k1 = generateIdempotencyKey("user-a", "2026-11-04", 450, "Swiggy", "REF1");
  const k2 = generateIdempotencyKey("user-b", "2026-11-04", 450, "Swiggy", "REF1");
  assert(/^tx_[a-f0-9]{32}$/.test(k1), "Idempotency key is a 128-bit SHA-256 tx_ digest");
  assert(k1 !== k2, "Idempotency keys are strictly scoped per userId");

  const hostileCsv = `Date,Narration,Debit,Credit,RefNo
not-a-date,UPI/SWIGGY,450.00,,REF1
2026-11-05,=HYPERLINK("http://evil.example"),200.00,,REF2
`;
  const hostileParsed = parseBankStatementCSV(hostileCsv, "user_1");
  assertEqual(hostileParsed.validRows.length, 1, "Rejects CSV row with invalid date instead of substituting today");
  assert(hostileParsed.validRows[0].description.startsWith("'="), "CSV importer neutralizes formula descriptions");

  // 6D. RFC 6238 TOTP & AES-256-GCM 2FA (Check R2.4)
  const testSecretMaterial = "0123456789abcdef0123456789abcdef";
  const totpSecret = generateTotpSecret();
  const otpUri = buildOtpAuthUri("user@finlit.in", totpSecret);
  assert(otpUri.startsWith("otpauth://totp/Fin-Lit"), "Builds valid otpauth:// TOTP URI");
  const fixedTs = 1700000000000;
  const codeNow = generateTotpCode(totpSecret, fixedTs);
  assert(/^\d{6}$/.test(codeNow), "Generates 6-digit TOTP code");
  assert(verifyTotpCode(totpSecret, codeNow, 1, fixedTs), "Verifies valid TOTP code");
  assert(!verifyTotpCode(totpSecret, "000000", 1, fixedTs) || codeNow === "000000", "Rejects invalid TOTP code");

  const encSecret = encryptTotpSecret(totpSecret, testSecretMaterial);
  assertEqual(decryptTotpSecret(encSecret, testSecretMaterial), totpSecret, "Encrypts & decrypts TOTP secret with AES-256-GCM");

  const { plainCodes, hashedCodes } = generateBackupCodes(8);
  assertEqual(plainCodes.length, 8, "Generates 8 recovery backup codes");
  const firstUse = consumeBackupCode(plainCodes[0], JSON.stringify(hashedCodes));
  assert(firstUse.matched === true, "Consumes valid backup code once");
  const replayUse = consumeBackupCode(plainCodes[0], firstUse.remainingJson);
  assert(replayUse.matched === false, "Rejects replayed single-use backup code");

  // 6E. Spoofed Host / IP / CSRF Protections (Checks 2.3, 5.5, 6.5, R2.2)
  const spoofedHostReq = mockRequest("POST", {
    host: "evil.example",
    "x-forwarded-host": "phishing.example",
    "x-forwarded-proto": "http",
  });
  const baseUrl = getAppBaseUrl(spoofedHostReq);
  assert(!baseUrl.includes("evil.example") && !baseUrl.includes("phishing.example"), "getAppBaseUrl ignores spoofed Host & X-Forwarded-Host headers");

  const spoofedIpReq = mockRequest("POST", {
    "x-forwarded-for": "1.1.1.1, 203.0.113.42",
  });
  assertEqual(getTrustedClientIp(spoofedIpReq), "203.0.113.42", "Ignores spoofable leftmost X-Forwarded-For IP");

  const vercelIpReq = mockRequest("POST", {
    "x-forwarded-for": "1.1.1.1",
    "x-vercel-forwarded-for": "198.51.100.7",
  });
  assertEqual(getTrustedClientIp(vercelIpReq), "198.51.100.7", "Prefers trusted x-vercel-forwarded-for IP");

  const crossSiteRes = assertSameOrigin(
    mockRequest("POST", { "sec-fetch-site": "cross-site", origin: "https://evil.example" })
  );
  assert(crossSiteRes !== null && crossSiteRes.status === 403, "assertSameOrigin blocks cross-site POST (403)");

  const trustedOriginRes = assertSameOrigin(
    mockRequest("POST", { "sec-fetch-site": "same-origin", origin: "https://fin-lit-three.vercel.app" })
  );
  assert(trustedOriginRes === null, "assertSameOrigin permits trusted production origin");

  // 6F. HS256 Session & Pending-MFA Token Isolation (Checks 2.5, R2.4)
  process.env.AUTH_SECRET = process.env.AUTH_SECRET || "unit_test_secret_material_32bytes_min";
  const sessionJwt = await signSessionToken({ userId: "u-123", email: "u@example.com", sv: 3 });
  const decodedSession = await verifySessionToken(sessionJwt);
  assert(decodedSession !== null && decodedSession.userId === "u-123" && decodedSession.sv === 3 && decodedSession.jti.length > 0, "Signs and verifies HS256 session JWT with sv & jti");

  const algNoneToken =
    Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url") +
    "." +
    Buffer.from(JSON.stringify({ userId: "u-123", email: "u@example.com", sv: 3 })).toString("base64url") +
    ".";
  assert((await verifySessionToken(algNoneToken)) === null, "Rejects unsigned alg:none JWT");

  const mfaJwt = await signMfaPendingToken({ userId: "u-123", email: "u@example.com", sv: 3 });
  assert((await verifySessionToken(mfaJwt)) === null, "Rejects MFA-pending cookie on normal session verification");
  const decodedMfa = await verifyMfaPendingToken(mfaJwt);
  assert(decodedMfa !== null && decodedMfa.mfaPending === true && decodedMfa.sv === 3, "Verifies MFA-pending token only via verifyMfaPendingToken");

  // 6G. 30-Day AI Budget Recommendation Unlock & History-Backed Allocator
  const refNow = new Date("2026-12-22T00:00:00Z");
  const day0 = getAiBudgetEligibility(new Date("2026-12-22T00:00:00Z"), refNow);
  assertEqual(day0.unlocked, false, "AI budget recommendation is locked on Day 0");
  assertEqual(day0.daysRemaining, 30, "Day 0 shows 30 days remaining to unlock");

  const day29 = getAiBudgetEligibility(new Date("2026-11-23T00:00:00Z"), refNow);
  assertEqual(day29.unlocked, false, "AI budget recommendation stays locked on Day 29");
  assertEqual(day29.daysRemaining, 1, "Day 29 shows 1 day remaining to unlock");

  const day30 = getAiBudgetEligibility(new Date("2026-11-22T00:00:00Z"), refNow);
  assertEqual(day30.unlocked, true, "AI budget recommendation unlocks on Day 30");
  assertEqual(day30.daysRemaining, 0, "Day 30 shows 0 days remaining");

  const aiRec = computeHistoryBackedAiAllocations({
    categories: [
      { id: "c-food", name: "Food & Dining" },
      { id: "c-groc", name: "Groceries" },
      { id: "c-ent", name: "Entertainment" },
    ],
    historicalExpenses: [
      { categoryId: "c-food", amount: 9000 },
      { categoryId: "c-groc", amount: 3000 },
    ],
    totalIncome: 50000,
    savingsTarget: 10000,
    occupationType: "WORKING_PROFESSIONAL",
  });
  const totalAiAlloc = aiRec.allocations.reduce((s, a) => s + a.allocatedAmount, 0);
  const foodAlloc = aiRec.allocations.find((a) => a.categoryId === "c-food");
  const entAlloc = aiRec.allocations.find((a) => a.categoryId === "c-ent");
  assertEqual(aiRec.basedOnRealHistory, true, "Uses real historical spending when expenses exist");
  assertEqual(totalAiAlloc, 40000, "History-backed AI allocations sum exactly to discretionary pool");
  assert(foodAlloc.allocatedAmount > entAlloc.allocatedAmount, "Allocates more budget to highest historical spending category");

  console.log("\n=======================================================");
  console.log(`🏁 TEST SUMMARY: ${testsPassed} PASSED, ${testsFailed} FAILED`);
  console.log("=======================================================\n");

  if (testsFailed > 0) {
    process.exit(1);
  }
}

runAllSuites().catch((err) => {
  console.error("Test runner crashed:", err);
  process.exit(1);
});
