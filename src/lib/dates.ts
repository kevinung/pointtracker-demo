// Dates without a time are "YYYY-MM-DD" text, so a time zone can never move them.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY = 86_400_000;

function utc(day: string): number {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return Date.UTC(year, month - 1, date);
}

export function isDay(text: unknown): text is string {
  if (typeof text !== "string" || !/^(19|20|21)\d\d-\d\d-\d\d$/.test(text)) return false;
  const time = utc(text);
  return new Date(time).toISOString().slice(0, 10) === text;
}

/** The date on the user's own calendar. */
export function localDay(now: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY);

export const addDays = (day: string, days: number) => new Date(utc(day) + days * DAY).toISOString().slice(0, 10);

/** The same date some months later, or the month's last day when it has no such date. */
export function addMonths(day: string, months: number): string {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(date, last))).toISOString().slice(0, 10);
}

export function niceDay(day: string): string {
  const [year, month = 1, date = 1] = day.split("-").map(Number);
  return `${MONTHS[month - 1]} ${date}, ${year}`;
}

/** Anything more than a day from now is refused. */
export const isToday = (day: unknown, now: Date): day is string =>
  isDay(day) && Math.abs(daysBetween(now.toISOString().slice(0, 10), day)) <= 1;
