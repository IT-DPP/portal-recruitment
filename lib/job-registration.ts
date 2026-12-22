export type JobRegistrationPrefix = "D1" | "D0";

export const JOB_REGISTRATION_PREFIXES: JobRegistrationPrefix[] = ["D1", "D0"];

const ROMAN_MONTHS = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
] as const;

/**
 * Converts a 0-indexed JS month (0..11) to Roman numeral (I..XII).
 */
export function monthToRoman(monthIndex: number): string {
  return ROMAN_MONTHS[monthIndex] ?? "I";
}

/**
 * Formats a Job Opening registration number as:
 *   <PREFIX>/<NNN>/DPP/<ROMAN_MONTH>/<YYYY>
 * Example: D1/001/DPP/XII/2026 or D0/006/DPP/V/2024
 */
export function formatJobRegistrationNumber(
  prefix: JobRegistrationPrefix,
  sequence: number,
  date: Date = new Date(),
): string {
  const safeSeq = Math.max(1, Math.floor(sequence));
  const paddedSeq = String(safeSeq).padStart(3, "0");
  const romanMonth = monthToRoman(date.getMonth());
  const year = date.getFullYear();
  return `${prefix}/${paddedSeq}/DPP/${romanMonth}/${year}`;
}

/**
 * Computes the next sequential number (default 1 -> "001") for a given prefix ("D1" or "D0")
 * by scanning all existing JobOpening `noRegistrasi` values matching `<PREFIX>/<digits>/DPP/...`.
 */
export function computeNextRegistrationSequence(
  existingNoRegistrasiList: string[],
  prefix: JobRegistrationPrefix,
): number {
  const regex = new RegExp(`^${prefix}\\/(\\d+)\\/DPP\\/`, "i");
  let maxSeq = 0;

  for (const reg of existingNoRegistrasiList) {
    if (!reg) continue;
    const match = reg.trim().match(regex);
    if (match && match[1]) {
      const parsed = parseInt(match[1], 10);
      if (!Number.isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }

  return maxSeq + 1;
}
