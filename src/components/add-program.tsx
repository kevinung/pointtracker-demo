import { useRouter } from "@/router";
import { useState, useTransition } from "react";
import { localDay, niceDay } from "@/lib/dates";
import { plainValue, readPoints, readValue } from "@/lib/format";
import type { AnyProgram } from "@/lib/types";
import { addAccount } from "@/demo/actions";
import { lastActivityLabel, NO_RULE } from "./expiration-settings";
import { BAD_PAST_DATE, Field, NOT_SAVED, Optional } from "./field";
import { useToday } from "./use-today";

const OTHER = "other";

export function AddProgram({ programs }: { programs: AnyProgram[] }) {
  const router = useRouter();
  const [id, setId] = useState(programs[0]?.id ?? OTHER);
  const [name, setName] = useState("");
  const [balance, setBalance] = useState("");
  const [value, setValue] = useState<string | null>(null);
  const [expires, setExpires] = useState("");
  const [active, setActive] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  const program = programs.find((p) => p.id === id);
  const rule = program?.rule ?? null;
  const today = useToday();
  const valueText = value ?? (program && program.value !== null ? plainValue(program.value) : "");

  function add() {
    const points = readPoints(balance);
    const worth = readValue(valueText);
    if (!program && !name.trim()) return setError("Enter the program's name.");
    if (points === null) return setError("Enter the points you have, as a whole number.");
    if (worth === null) return setError("Enter what a point is worth, like 1.50.");
    const now = localDay(new Date());
    const lastActivityOn = (rule?.months && active) || null;
    if (lastActivityOn && lastActivityOn > now) return setError(BAD_PAST_DATE);
    setError("");
    start(async () => {
      const done = await addAccount({ programId: program?.id ?? null, name, points, value: worth, expiresOn: (!rule && expires) || null, lastActivityOn, today: now })
        .catch(() => ({ ok: false as const, error: NOT_SAVED }));
      if (done.ok) router.push("/balances");
      else setError(done.error);
    });
  }

  return (
    <div className="narrow">
      <div className="fld">
        <label htmlFor="program">Program</label>
        <select className="box" id="program" value={program?.id ?? OTHER} onChange={(event) => { setId(event.target.value); setValue(null); setActive(""); setError(""); }}>
          {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          <option value={OTHER}>Something else</option>
        </select>
      </div>
      {!program && <Field id="name" label="Program name" value={name} onChange={setName} maxLength={60} hint="Just the name. Never enter a membership number or password." />}
      <Field id="balance" label="Points you have now" mode="numeric" placeholder="0" value={balance} onChange={setBalance} />
      <Field id="value" label="What a point is worth to you, in cents" mode="decimal" value={valueText} onChange={setValue}
        hint={!program || program.value === null ? "For example, 1.00." : program.value === program.publishedValue
          ? `Frequent Miler's value, checked ${niceDay(program.publishedOn!)}. Change it if you like.` : "Your own value. Change it if you like."} />
      {!rule && <Field id="expires" label={<>Points expire on <Optional /></>} type="date" value={expires} onChange={setExpires} hint={NO_RULE} />}
      {rule && rule.months !== null && (
        <Field id="activity" label={<>{lastActivityLabel(rule)} <Optional /></>} type="date" max={today ?? undefined} value={active} onChange={setActive}
          hint={`${rule.unit === "miles" ? "Miles" : "Points"} expire after ${rule.months} months with no activity. Add the date to get an estimate.`} />
      )}
      {rule && rule.months === null && <p className="small muted">{rule.note}</p>}
      {error && <p className="bad" role="alert">{error}</p>}
      <div><button type="button" className="btn" disabled={busy} onClick={add}>Add program</button></div>
    </div>
  );
}
