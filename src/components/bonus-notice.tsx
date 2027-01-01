import { Link } from "@/router";
import { bonusesOn } from "@/lib/conversion";
import { daysBetween } from "@/lib/dates";
import type { Transfers } from "@/lib/types";
import { moveAll, shortDay } from "./convert-parts";
import { useToday } from "./use-today";

const DAYS = 7;

/** A line in a bonus's last week, when it's on points the user has and converting wouldn't lose value. */
export function BonusNotice({ data }: { data: Transfers }) {
  const today = useToday();
  if (!today) return null;
  const ending = bonusesOn(data.bonuses, today).filter((b) => {
    if (daysBetween(today, b.endsOn) > DAYS) return false;
    const move = moveAll(data, b.from, b.to, today, [b]);
    return move !== null && move.sent > 0 && (move.gainCents ?? 0) >= 0;
  });
  const [bonus] = ending;
  if (!bonus) return null;
  const name = (id: string) => data.programs.find((p) => p.id === id)?.shortName ?? id;
  const more = ending.length - 1;
  return (
    <div className="notice">
      <span>
        <b>{bonus.percent}% more</b> from {name(bonus.from)} to {name(bonus.to)} ends {shortDay(bonus.endsOn)}.
        {more > 0 && ` ${more} more ${more > 1 ? "bonuses end" : "bonus ends"} this week.`}
      </span>
      <Link className="link" href="/convert/bonuses">See bonuses</Link>
    </div>
  );
}
