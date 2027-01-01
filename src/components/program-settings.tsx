import { useState, useTransition } from "react";
import { localDay, niceDay } from "@/lib/dates";
import { cents, plainValue, points, readPoints, readValue, signedPoints } from "@/lib/format";
import type { Outcome, Program } from "@/lib/types";
import { describe, expirationOf } from "@/lib/expiration";
import { setBalance, setValue } from "@/demo/actions";
import { ExpirationSettings, lastActivityLabel } from "./expiration-settings";
import { BAD_PAST_DATE, BAD_POINTS, BAD_VALUE, Field, NOT_SAVED, Optional } from "./field";
import { useToday } from "./use-today";

type Part = "balance" | "value" | "expiration";

export function ProgramSettings({ program }: { program: Program & { balance: number } }) {
  // Null means "show what's saved", so each box follows the page after a save.
  const [balance, setBalanceText] = useState<string | null>(null);
  const [active, setActive] = useState("");
  const [value, setValueText] = useState<string | null>(null);
  const [message, setMessage] = useState<{ part: Part; text: string } | null>(null);
  const [busy, start] = useTransition();

  const newBalance = balance === null ? program.balance : readPoints(balance);
  const newValue = value === null ? program.value : readValue(value);
  const today = useToday();
  const changed = newBalance !== null && newBalance !== program.balance;
  const asksActivity = changed && program.rule !== null && program.rule.months !== null && !program.exempt;
  const own = program.value !== program.publishedValue;

  function save<T>(part: Part, action: () => Promise<Outcome<T>>, after: (data: T) => string) {
    setMessage(null);
    start(async () => {
      const done = await action().catch(() => ({ ok: false as const, error: NOT_SAVED }));
      setMessage({ part, text: done.ok ? after(done.data) : done.error });
    });
  }
  function saveBalance(points: number) {
    const now = localDay(new Date());
    const day = asksActivity && active ? active : null;
    if (day && day > now) return setMessage({ part: "balance", text: BAD_PAST_DATE });
    save("balance", () => setBalance(program.id, points, day, now), (done) => {
      setBalanceText(null);
      setActive("");
      if (done === "same") return "That's already your balance.";
      const last = day && program.lastActivityOn && program.lastActivityOn > day ? program.lastActivityOn : day;
      const expiration = expirationOf({ ...program, lastActivityOn: last });
      return day && expiration.kind === "estimate" ? `Balance saved. ${describe(expiration, now).text}.` : "Balance saved.";
    });
  }
  const said = (part: Part) => <p role="status" style={{ fontWeight: 700 }}>{message?.part === part && message.text}</p>;

  return (
    <div className="side">
      <section className="block">
        <h2>Update the balance</h2>
        <Field id="balance" label="Points you have now" mode="numeric" value={balance ?? points(program.balance)} onChange={(text) => { setBalanceText(text); setMessage(null); }}
          hint={newBalance !== null && (newBalance === program.balance ? "Type the number your program shows today." : `Adds ${signedPoints(newBalance - program.balance)} to the history.`)}
          error={newBalance === null ? BAD_POINTS : undefined} />
        {asksActivity && (
          <Field id="balance-activity" label={<>{lastActivityLabel(program.rule!)} <Optional /></>} type="date" max={today ?? undefined} value={active}
            onChange={(text) => { setActive(text); setMessage(null); }} hint="Updates the expiration estimate. Leave it empty if you're not sure." />
        )}
        <div>
          <button type="button" className="btn" disabled={busy || newBalance === null} onClick={() => newBalance !== null && saveBalance(newBalance)}>
            Save balance
          </button>
        </div>
        {said("balance")}
      </section>
      <section className="block">
        <h2>What a point is worth to you</h2>
        <Field id="value" label="Cents per point" mode="decimal" value={value ?? plainValue(program.value)} onChange={(text) => { setValueText(text); setMessage(null); }}
          hint={program.publishedValue === null ? "Your own value."
            : own ? `Your own value. Frequent Miler says ${cents(program.publishedValue)}.`
              : `Frequent Miler's value, checked ${niceDay(program.publishedOn!)}.`}
          error={newValue === null ? BAD_VALUE : undefined} />
        <div className="acts" style={{ margin: 0 }}>
          <button type="button" className="btn" disabled={busy || newValue === null} onClick={() => newValue !== null &&
            save("value", () => setValue(program.id, newValue), () => { setValueText(null); return "Value saved. New checks will use it."; })}>
            Save value
          </button>
          {program.publishedValue !== null && own && (
            <button type="button" className="link" disabled={busy} onClick={() =>
              save("value", () => setValue(program.id, null), () => { setValueText(null); return "Back to Frequent Miler's value."; })}>
              Use Frequent Miler&apos;s value
            </button>
          )}
        </div>
        {said("value")}
        <p className="small muted">Past checks keep the value they used.</p>
      </section>
      <section className="block">
        <h2>Expiration</h2>
        <ExpirationSettings program={program} busy={busy} save={(action, after) => save("expiration", action, after)} fail={(text) => setMessage({ part: "expiration", text })} />
        {said("expiration")}
      </section>
    </div>
  );
}
