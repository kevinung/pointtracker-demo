import { Link } from "@/router";
import { type Bonus, bonusesOn, type Conversion, convert } from "@/lib/conversion";
import { daysBetween, niceDay } from "@/lib/dates";
import { money } from "@/lib/format";
import { TOOLKIT_LICENSE } from "@/lib/toolkit-license";
import type { Transfers } from "@/lib/types";

/** "Dec 30" */
export const shortDay = (day: string) => niceDay(day).split(",")[0];
export const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

export function endsIn(bonus: Bonus, today: string): string {
  const days = daysBetween(today, bonus.endsOn);
  return days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
}

/** What the user's points in one bank become in one program. Null when they can't move there, or there are none. */
export function moveAll(data: Transfers, from: string, to: string, today: string, bonuses = data.bonuses): Conversion | null {
  const bank = data.programs.find((p) => p.id === from);
  const program = data.programs.find((p) => p.id === to);
  if (!bank?.balance || !program) return null;
  return convert({ from, to, points: bank.balance, card: data.cards[from] ?? "", fromValue: bank.value, toValue: program.value, today }, data.routes, bonuses);
}

export function Gain({ cents, from, to, className = "" }: { cents: number; from: string; to: string; className?: string }) {
  return (
    <span className={`${className} ${cents > 0 ? "good" : cents < 0 ? "bad" : ""}`}>
      {cents === 0 ? `Worth the same to you as ${to} points.` : `Worth ${money(Math.abs(cents))} ${cents > 0 ? "more" : "less"} to you as ${to} points than as ${from} points.`}
    </span>
  );
}

export function Views({ data, today, now }: { data: Transfers; today: string; now: "program" | "bonuses" }) {
  const count = bonusesOn(data.bonuses, today).length;
  return (
    <nav className="ex" aria-label="Convert" style={{ marginTop: 0 }}>
      <Link className="chip" href="/convert" aria-current={now === "program" ? "page" : undefined}>By program</Link>
      <Link className="chip" href="/convert/bonuses" aria-current={now === "bonuses" ? "page" : undefined}>Bonuses{count > 0 && ` (${count})`}</Link>
    </nav>
  );
}

export function AboutRates({ data }: { data: Transfers }) {
  return (
    <details style={{ marginTop: 16 }}>
      <summary>About these rates</summary>
      <p className="small muted">
        Rates and bonuses come from the <a href="https://github.com/borski/travel-hacking-toolkit">Travel Hacking Toolkit</a>. Its rates were last checked{" "}
        {niceDay(data.ratesCheckedOn)}, and its bonuses {niceDay(data.bonusesCheckedOn)}. It can miss a bonus or a change, so check with the bank before you convert.
      </p>
      <details>
        <summary>License</summary>
        <p className="lic">{TOOLKIT_LICENSE}</p>
      </details>
    </details>
  );
}
