const group = (n: number) => String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, ",");
const MINUS = "\u2212";

export const points = (n: number) => (n < 0 ? MINUS : "") + group(n);
export const signedPoints = (n: number) => (n > 0 ? "+" : "") + points(n);

export function money(cents: number): string {
  const all = Math.abs(cents);
  const rest = all % 100;
  return `${cents < 0 ? MINUS : ""}$${group((all - rest) / 100)}.${String(rest).padStart(2, "0")}`;
}

/** Whole dollars, without a sign. */
export function dollars(cents: number): string {
  const all = Math.abs(cents) + 50;
  return `$${group((all - (all % 100)) / 100)}`;
}

/** 150 → "1.50" */
export const plainValue = (value: number) => `${(value - (value % 100)) / 100}.${String(value % 100).padStart(2, "0")}`;
/** 150 → "1.50¢" */
export const cents = (value: number) => `${plainValue(value)}\u00a2`;

// What someone types becomes a whole number, or null when it can't be read. Limits keep the math exact.
function decimal(text: string, digits: number): number | null {
  const match = /^\$?\s*(\d[\d,]*|)(?:\.(\d{0,2}))?$/.exec(text.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const whole = (match[1] || "0").replaceAll(",", "");
  return whole.length > digits ? null : Number(whole) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

export const MAX_CENTS = 999_999_999;
export const MAX_POINTS = 999_999_999;
export const MAX_VALUE = 10_000;

/** "$450" → 45000 */
export const readMoney = (text: string) => decimal(text, 7);

/** "1.5" → 150. Must be more than 0 and at most 100 cents. */
export function readValue(text: string): number | null {
  const value = decimal(text, 3);
  return value !== null && value > 0 && value <= MAX_VALUE ? value : null;
}

/** "25,000" → 25000 */
export function readPoints(text: string): number | null {
  const plain = text.trim().replaceAll(",", "");
  return /^\d{1,9}$/.test(plain) ? Number(plain) : null;
}
