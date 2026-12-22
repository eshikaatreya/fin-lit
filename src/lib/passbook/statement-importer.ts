// Fin-Lit Bank & UPI Statement Importer
// Spec Section 5 & Audit Checks 4.2, 5.2, 5.3, 11.2:
// SHA-256 idempotency deduplication, formula-injection neutralization, strict bounds & date checks.

import crypto from "crypto";
import { predictTransactionCategory } from "../ai/categorizer";
import { neutralizeCsvCell } from "../security";

export const MAX_CSV_BYTES = 512_000; // 512 KB
export const MAX_CSV_ROWS = 2_000;

export interface ParsedStatementRow {
  date: Date;
  merchant: string;
  description: string;
  amount: number;
  type: "EXPENSE" | "INCOME";
  referenceId?: string;
  paymentMethod: string;
  suggestedCategory: string;
  idempotencyKey: string;
}

export interface StatementImportResult {
  totalRows: number;
  validRows: ParsedStatementRow[];
  duplicatesCount: number;
  errors: string[];
}

/**
 * Cryptographic SHA-256 deterministic idempotency key (Check 4.2 & 11.3).
 */
export function generateIdempotencyKey(
  userId: string,
  dateStr: string,
  amount: number,
  merchant: string,
  ref: string = ""
): string {
  const normalizedAmount = Number.isFinite(amount) ? amount.toFixed(2) : "0.00";
  const raw = `${userId}|${dateStr}|${normalizedAmount}|${merchant.toLowerCase().trim()}|${ref.trim()}`;
  const digest = crypto.createHash("sha256").update(raw).digest("hex").slice(0, 32);
  return `tx_${digest}`;
}

/**
 * Parses raw CSV string into normalized transaction records with Indian banking header heuristics.
 */
export function parseBankStatementCSV(
  csvContent: string,
  userId: string,
  existingIdempotencyKeys: Set<string> = new Set()
): StatementImportResult {
  if (typeof csvContent !== "string" || Buffer.byteLength(csvContent, "utf8") > MAX_CSV_BYTES) {
    return {
      totalRows: 0,
      validRows: [],
      duplicatesCount: 0,
      errors: ["CSV file exceeds the 512 KB maximum size limit."],
    };
  }

  const lines = csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      totalRows: 0,
      validRows: [],
      duplicatesCount: 0,
      errors: ["CSV file is empty or does not contain header and data rows."],
    };
  }

  if (lines.length - 1 > MAX_CSV_ROWS) {
    return {
      totalRows: lines.length - 1,
      validRows: [],
      duplicatesCount: 0,
      errors: [`CSV exceeds the maximum limit of ${MAX_CSV_ROWS} rows per import.`],
    };
  }

  // 1. Identify header index and map columns
  const headerLine = lines[0];
  const headers = headerLine.split(",").map((h) => h.toLowerCase().replace(/["\s_]/g, ""));

  let dateIdx = -1;
  let descIdx = -1;
  let debitIdx = -1;
  let creditIdx = -1;
  let amountIdx = -1;
  let typeIdx = -1;
  let refIdx = -1;

  headers.forEach((h, idx) => {
    if (h.includes("date") || h.includes("txndate") || h.includes("valuedate")) dateIdx = idx;
    else if (
      h.includes("narration") ||
      h.includes("description") ||
      h.includes("particular") ||
      h.includes("merchant") ||
      h.includes("remark")
    )
      descIdx = idx;
    else if (h.includes("debit") || h.includes("withdrawal") || h.includes("dr")) debitIdx = idx;
    else if (h.includes("credit") || h.includes("deposit") || h.includes("cr")) creditIdx = idx;
    else if (h.includes("amount") || h.includes("txnamount")) amountIdx = idx;
    else if (h.includes("type")) typeIdx = idx;
    else if (h.includes("ref") || h.includes("utr") || h.includes("cheque") || h.includes("rrn"))
      refIdx = idx;
  });

  if (dateIdx === -1 || (descIdx === -1 && amountIdx === -1)) {
    return {
      totalRows: 0,
      validRows: [],
      duplicatesCount: 0,
      errors: [
        "Unable to auto-detect required columns ('Date', 'Description/Particulars', 'Amount/Debit/Credit').",
      ],
    };
  }

  const validRows: ParsedStatementRow[] = [];
  let duplicatesCount = 0;
  const errors: string[] = [];

  // 2. Parse data rows
  for (let i = 1; i < lines.length; i++) {
    const rawLine = lines[i];
    const cols = rawLine
      .split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)
      .map((c) => c.replace(/^"|"$/g, "").trim());

    if (cols.length <= Math.max(dateIdx, descIdx)) continue;

    try {
      const rawDate = cols[dateIdx];
      const parsedDate = new Date(rawDate);
      if (
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.getFullYear() < 1990 ||
        parsedDate.getFullYear() > 2100
      ) {
        errors.push(`Row ${i + 1}: Invalid transaction date skipped.`);
        continue;
      }

      const rawDesc = descIdx !== -1 ? cols[descIdx] || "UPI Transaction" : "Transaction";
      const rawRef = refIdx !== -1 ? cols[refIdx] || "" : "";

      let amount = 0;
      let type: "EXPENSE" | "INCOME" = "EXPENSE";

      if (debitIdx !== -1 && creditIdx !== -1) {
        const debitVal = parseFloat(cols[debitIdx]?.replace(/,/g, "") || "0");
        const creditVal = parseFloat(cols[creditIdx]?.replace(/,/g, "") || "0");

        if (Number.isFinite(creditVal) && creditVal > 0) {
          amount = creditVal;
          type = "INCOME";
        } else if (Number.isFinite(debitVal) && debitVal > 0) {
          amount = debitVal;
          type = "EXPENSE";
        }
      } else if (amountIdx !== -1) {
        const amtVal = parseFloat(cols[amountIdx]?.replace(/,/g, "") || "0");
        if (!Number.isFinite(amtVal)) continue;
        if (amtVal < 0) {
          amount = Math.abs(amtVal);
          type = "EXPENSE";
        } else {
          amount = amtVal;
          if (typeIdx !== -1) {
            const rawType = (cols[typeIdx] || "").toLowerCase();
            type = rawType.includes("cr") || rawType.includes("income") ? "INCOME" : "EXPENSE";
          }
        }
      }

      if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) continue;

      // Clean merchant name from UPI narration
      let merchant = rawDesc;
      if (rawDesc.toUpperCase().includes("UPI/")) {
        const parts = rawDesc.split("/");
        if (parts.length >= 2 && parts[1].length > 1) {
          merchant = parts[1].trim();
        }
      } else if (rawDesc.toLowerCase().includes("pos-")) {
        merchant = rawDesc.replace(/pos-/i, "").trim();
      }

      // Neutralize formula-injection prefixes (=, +, -, @, tab, CR) and clamp lengths
      const safeMerchant = neutralizeCsvCell(merchant).slice(0, 120) || "UPI Transaction";
      const safeDesc = neutralizeCsvCell(rawDesc).slice(0, 300);
      const safeRef = rawRef
        ? neutralizeCsvCell(rawRef).slice(0, 80)
        : `UPI/${crypto.randomInt(100_000_000_000, 999_999_999_999)}/CR`;

      const idempotencyKey = generateIdempotencyKey(
        userId,
        parsedDate.toISOString().slice(0, 10),
        amount,
        safeMerchant,
        rawRef
      );

      if (existingIdempotencyKeys.has(idempotencyKey)) {
        duplicatesCount++;
        continue;
      }

      const catPrediction = predictTransactionCategory(safeMerchant, safeDesc, amount);

      validRows.push({
        date: parsedDate,
        merchant: safeMerchant,
        description: safeDesc,
        amount,
        type,
        referenceId: safeRef,
        paymentMethod: "UPI",
        suggestedCategory: catPrediction.suggestedCategory,
        idempotencyKey,
      });

      existingIdempotencyKeys.add(idempotencyKey);
    } catch {
      errors.push(`Row ${i + 1}: Malformed CSV row skipped.`);
    }
  }

  return {
    totalRows: lines.length - 1,
    validRows,
    duplicatesCount,
    errors,
  };
}
