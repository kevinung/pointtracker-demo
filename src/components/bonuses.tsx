import { Link } from "@/router";
import { type Bonus, bonusesOn } from "@/lib/conversion";
import { niceDay } from "@/lib/dates";
import { points } from "@/lib/format";
import type { Transfers } from "@/lib/types";
import { AboutRates, endsIn, Gain, moveAll, shortDay, Views } from "./convert-parts";
import { useToday } from "./use-today";

export function Bonuses({ data, serverToday }: { data: Transfers; serverToday: string }) {
  const today = useToday() ?? serverToday;
  const on = bonusesOn(data.bonuses, today);
  const has = (b: Bonus) => (data.programs.find((p) => p.id === b.from)?.balance ?? 0) > 0;
  const groups = [["On points you have", on.filter(has)], ["On other points", on.filter((b) => !has(b))]] as const;
  return (
    <main className="in page">
      <Views data={data} today={today} now="bonuses" />
      <h1>Transfer bonuses</h1>
      <p className="muted empty">Get extra points when you convert before a bonus ends.</p>
      <div style={{ maxWidth: 720, marginTop: 22 }}>
        {groups.map(([title, bonuses]) => bonuses.length > 0 && (
          <section key={title} className="group">
            <h2>{title}</h2>
            {bonuses.map((b) => <Row key={`${b.from} ${b.to} ${b.startsOn}`} bonus={b} data={data} today={today} />)}
          </section>
        ))}
        {on.length === 0 && (
          <>
            <h2>No bonuses right now</h2>
            <p className="muted" style={{ marginTop: 6 }}>The list was last checked {niceDay(data.bonusesCheckedOn)}. New bonuses show up here when it&apos;s updated.</p>
          </>
        )}
        <AboutRates data={data} />
      </div>
    </main>
  );
}

function Row({ bonus, data, today }: { bonus: Bonus; data: Transfers; today: string }) {
  const name = (id: string) => data.programs.find((p) => p.id === id)?.shortName ?? id;
  const from = name(bonus.from);
  const to = name(bonus.to);
  const move = moveAll(data, bonus.from, bonus.to, today, [bonus]);
  const plain = moveAll(data, bonus.from, bonus.to, today, []);
  return (
    <article className="bonus">
      <div className="tp"><h3>{from} to {to}</h3><span className="pill">{bonus.percent}% more</span></div>
      <p className="soon">Ends {shortDay(bonus.endsOn)}, {endsIn(bonus, today)}</p>
      {move && plain && move.sent > 0 && (
        <>
          <p>Your {points(move.sent)} {from} points would become <b>{points(move.got)}</b> instead of {points(plain.got)}.</p>
          {move.gainCents !== null && <p><Gain cents={move.gainCents} from={from} to={to} /></p>}
        </>
      )}
      <p className="small muted">
        {bonus.sourcesAgree ? "Two sources agree." : "Only one source lists this."} Checked {niceDay(data.bonusesCheckedOn)}. Check the terms before you convert.{" "}
        <a href={bonus.sourceUrl}>See the source</a>
      </p>
      <div><Link className="link" href={`/convert?to=${bonus.to}`}>See all your {to} points</Link></div>
    </article>
  );
}
