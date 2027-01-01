import { useState } from "react";
import { localDay, niceDay } from "@/lib/dates";
import { plainValue, readPoints, readValue } from "@/lib/format";
import type { Program } from "@/lib/types";
import { addAccount } from "@/demo/changes";
import { apply } from "@/demo/store";
import { go } from "@/router";
import { Field, Optional } from "./field";

const OTHER = "other";

export function AddProgram({ programs }: { programs: Program[] }) {
  const [id, setId] = useState(programs[0]?.id ?? OTHER);
  const [name, setName] = useState("");
  const [balance, setBalance] = useState("");
  const [value, setValue] = useState<string | null>(null);
  const [expires, setExpires] = useState("");
  const [error, setError] = useState("");

  const program = programs.find((p) => p.id === id);
  const valueText = value ?? (program ? plainValue(program.value) : "");

  function add() {
    const points = readPoints(balance);
    const worth = readValue(valueText);
    if (!program && !name.trim()) return setError("Enter the program's name.");
    if (points === null) return setError("Enter the points you have, as a whole number.");
    if (worth === null) return setError("Enter what a point is worth, like 1.50.");
    const done = apply((state) => addAccount(state, { programId: program?.id ?? null, name, points, value: worth, expiresOn: expires || null, today: localDay(new Date()) }));
    if (done.ok) go("/balances");
    else setError(done.error);
  }

  return (
    <div className="narrow">
      <div className="fld">
        <label htmlFor="program">Program</label>
        <select className="box" id="program" value={program?.id ?? OTHER} onChange={(event) => { setId(event.target.value); setValue(null); setError(""); }}>
          {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          <option value={OTHER}>Something else</option>
        </select>
      </div>
      {!program && <Field id="name" label="Program name" value={name} onChange={setName} maxLength={60} hint="Just the name. Never enter a membership number or password." />}
      <Field id="balance" label="Points you have now" mode="numeric" placeholder="0" value={balance} onChange={setBalance} />
      <Field id="value" label="What a point is worth to you, in cents" mode="decimal" value={valueText} onChange={setValue}
        hint={!program ? "For example, 1.00." : program.value === program.publishedValue
          ? `Frequent Miler's value, checked ${niceDay(program.publishedOn!)}. Change it if you like.` : "Your own value. Change it if you like."} />
      <Field id="expires" label={<>Points expire on <Optional /></>} type="date" value={expires} onChange={setExpires} />
      {error && <p className="bad" role="alert">{error}</p>}
      <div><button type="button" className="btn" onClick={add}>Add program</button></div>
    </div>
  );
}
