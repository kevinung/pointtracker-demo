import { useState } from "react";
import { localDay, niceDay } from "@/lib/dates";
import { cents, plainValue, points, readPoints, readValue, signedPoints } from "@/lib/format";
import type { Program } from "@/lib/types";
import { setBalance, setExpiration, setValue, type Change } from "@/demo/changes";
import type { State } from "@/demo/data";
import { apply } from "@/demo/store";
import { BAD_POINTS, BAD_VALUE, Field } from "./field";

type Part = "balance" | "value" | "expiration";

export function ProgramSettings({ program }: { program: Program & { balance: number } }) {
  // Null means "show what's saved", so each box follows the page after a save.
  const [balance, setBalanceText] = useState<string | null>(null);
  const [value, setValueText] = useState<string | null>(null);
  const [message, setMessage] = useState<{ part: Part; text: string } | null>(null);

  const newBalance = balance === null ? program.balance : readPoints(balance);
  const newValue = value === null ? program.value : readValue(value);
  const own = program.value !== program.publishedValue;

  function save(part: Part, change: (state: State) => Change, after: string) {
    const done = apply(change);
    if (done.ok) {
      setBalanceText(null);
      setValueText(null);
    }
    setMessage({ part, text: done.ok ? after : done.error });
  }
  const said = (part: Part) => <p role="status" style={{ fontWeight: 700 }}>{message?.part === part && message.text}</p>;

  return (
    <div className="side">
      <section className="block">
        <h2>Update the balance</h2>
        <Field id="balance" label="Points you have now" mode="numeric" value={balance ?? points(program.balance)} onChange={(text) => { setBalanceText(text); setMessage(null); }}
          hint={newBalance !== null && (newBalance === program.balance ? "Type the number your program shows today." : `Adds ${signedPoints(newBalance - program.balance)} to the history.`)}
          error={newBalance === null ? BAD_POINTS : undefined} />
        <div>
          <button type="button" className="btn" disabled={newBalance === null} onClick={() => newBalance !== null &&
            save("balance", (state) => setBalance(state, program.id, newBalance, localDay(new Date())), newBalance === program.balance ? "That's already your balance." : "Balance saved.")}>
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
          <button type="button" className="btn" disabled={newValue === null} onClick={() => newValue !== null &&
            save("value", (state) => setValue(state, program.id, newValue), "Value saved. New checks will use it.")}>
            Save value
          </button>
          {program.publishedValue !== null && own && (
            <button type="button" className="link" onClick={() =>
              save("value", (state) => setValue(state, program.id, null), "Back to Frequent Miler's value.")}>
              Use Frequent Miler&apos;s value
            </button>
          )}
        </div>
        {said("value")}
        <p className="small muted">Past checks keep the value they used.</p>
      </section>
      <section className="block">
        <h2>Expiration</h2>
        <Expiration key={program.expiresOn} day={program.expiresOn}
          onSave={(day) => save("expiration", (state) => setExpiration(state, program.id, day), "Expiration date saved.")} />
        {said("expiration")}
      </section>
    </div>
  );
}

function Expiration({ day, onSave }: { day: string | null; onSave: (day: string | null) => void }) {
  const [text, setText] = useState(day ?? "");
  return (
    <>
      <Field id="expires" label="Points expire on" type="date" value={text} onChange={setText} hint="Leave it empty if they don't expire." />
      <div><button type="button" className="btn" disabled={text === (day ?? "")} onClick={() => onSave(text || null)}>Save date</button></div>
    </>
  );
}
