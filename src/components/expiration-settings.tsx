import { useOptimistic, useState } from "react";
import { localDay, niceDay } from "@/lib/dates";
import { byRule, describe, expirationOf, lastActivity } from "@/lib/expiration";
import type { ExpirationRule, Outcome, Program } from "@/lib/types";
import { setExempt, setExpiration, setLastActivity } from "@/demo/actions";
import { BAD_PAST_DATE, Field } from "./field";
import { useToday } from "./use-today";

export const lastActivityLabel = (rule: ExpirationRule) => `Last time you earned${rule.earnOnly ? "" : " or used"} ${rule.unit}`;
export const NO_RULE = "We don't know this program's rule, so enter the date yourself.";

type Props = {
  program: Program;
  busy: boolean;
  save: (action: () => Promise<Outcome>, after: () => string) => void;
  fail: (message: string) => void;
};

export function ExpirationSettings({ program, busy, save, fail }: Props) {
  const today = useToday();
  const [entering, setEntering] = useState(false);
  // Shows the tick at once, and takes it back if the save fails.
  const [ticked, setTicked] = useOptimistic(program.exempt);
  const { rule } = program;
  const expiration = expirationOf(program);
  const { text, soon, past } = describe(expiration, today);
  const headline = <p className={`exp ${soon ? "soon" : ""}`}>{text}</p>;
  const Unit = rule?.unit === "miles" ? "Miles" : "Points";

  if (!rule || entering || expiration.kind === "own") {
    const ruled = byRule(program);
    return (
      <>
        {headline}
        {expiration.kind === "own" && (
          <p>
            Your own date.
            {ruled.kind === "estimate" && ` The rule suggests around ${niceDay(ruled.day)}.`}
            {ruled.kind === "never" && " The rule says they don't expire."}
          </p>
        )}
        <DateForm key={program.expiresOn} id="expires" label={`${Unit} expire on`} day={program.expiresOn} busy={busy}
          hint={rule ? "The date your program shows." : NO_RULE}
          onSave={(day) => {
            // Without a rule to go back to, an empty box removes the date.
            if (!day && rule) return fail("Enter a date.");
            save(() => setExpiration(program.id, day), () => { setEntering(false); return "Expiration date saved."; });
          }}>
          {rule && expiration.kind === "own" && (
            <button type="button" className="link" disabled={busy} onClick={() => save(() => setExpiration(program.id, null), () => "Using the rule.")}>
              Use the rule instead
            </button>
          )}
          {entering && expiration.kind !== "own" && <button type="button" className="link" onClick={() => setEntering(false)}>Cancel</button>}
        </DateForm>
      </>
    );
  }

  const last = lastActivity(program);
  const expires = rule.months !== null && !program.exempt;
  const exception = rule.exception && (
    <>
      <p>{Unit} don&apos;t expire {program.exempt ? "while" : "if"} this is true:</p>
      <label className="tick">
        <input type="checkbox" checked={ticked} disabled={busy}
          onChange={(event) => { const on = event.target.checked; save(() => { setTicked(on); return setExempt(program.id, on); }, () => "Saved."); }} />
        <span>{rule.exception}</span>
      </label>
    </>
  );
  return (
    <>
      {headline}
      {rule.months === null && <p>{rule.note}</p>}
      {expires && (
        <>
          {!last && <p>Add the date below to get an estimate.</p>}
          {last && past && <p><b>Check your program, then update this page.</b></p>}
          {last && soon && !past && <p><b>{rule.earnOnly ? "Earn" : "Earn or use"} {rule.unit} before then to keep them.</b></p>}
          <p>{Unit} expire after {rule.months} months with no activity. {rule.note}</p>
          <DateForm key={last?.day} id="activity" label={lastActivityLabel(rule)} day={last?.day ?? null} busy={busy} max={today ?? undefined}
            hint={last?.booking ? `From your booking: ${last.booking}.` : "Your program's activity page shows it."}
            onSave={(day) => {
              const now = localDay(new Date());
              if (!day) return fail("Enter a date.");
              if (day > now) return fail(BAD_PAST_DATE);
              save(() => setLastActivity(program.id, day, now), () => `Saved. ${describe(expirationOf({ ...program, lastActivityOn: day }), now).text}.`);
            }} />
        </>
      )}
      {exception}
      <p className="small muted">
        Source: <a href={rule.sourceUrl} target="_blank" rel="noreferrer">{rule.sourceName}</a>, checked {niceDay(rule.checkedOn)}. Programs can change their rules.
      </p>
      <div><button type="button" className="link" onClick={() => setEntering(true)}>Enter my own date</button></div>
    </>
  );
}

type DateFormProps = {
  id: string; label: string; hint: string; day: string | null; max?: string; busy: boolean;
  onSave: (day: string | null) => void; children?: React.ReactNode;
};

function DateForm({ id, label, hint, day, max, busy, onSave, children }: DateFormProps) {
  const [text, setText] = useState(day ?? "");
  return (
    <>
      <Field id={id} label={label} type="date" max={max} value={text} onChange={setText} hint={hint} />
      <div className="acts" style={{ margin: 0 }}>
        <button type="button" className="btn" disabled={busy || text === (day ?? "")} onClick={() => onSave(text || null)}>Save date</button>
        {children}
      </div>
    </>
  );
}
