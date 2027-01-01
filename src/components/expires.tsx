import { daysBetween, localDay, niceDay } from "@/lib/dates";

const SOON = 90;

export function Expires({ day }: { day: string | null }) {
  const left = day ? daysBetween(localDay(new Date()), day) : null;
  let text = day ? `Expires ${niceDay(day)}` : "No expiration date";
  if (day && left !== null && left < 0) text = `Expired ${niceDay(day)}`;
  else if (left === 0) text = "Expires today";
  else if (left !== null && left <= SOON) text = `Expires in ${left} ${left === 1 ? "day" : "days"}`;
  return <span className={`c3 small ${left !== null && left <= SOON ? "soon" : "muted"}`}>{text}</span>;
}
