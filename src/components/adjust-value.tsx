import { useEffect, useRef, useState, useTransition } from "react";
import { niceDay } from "@/lib/dates";
import { cents, plainValue, readValue } from "@/lib/format";
import type { Program } from "@/lib/types";
import { setValue } from "@/demo/actions";
import { BAD_VALUE, NOT_SAVED } from "./field";

/** Hidden behind a link, so the check itself stays short. */
export function AdjustValue({ program, onSaved }: { program: Program; onSaved: () => void }) {
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState("");
  const [busy, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const open = text !== null;

  useEffect(() => {
    if (open) input.current?.focus();
    else if (wasOpen.current) opener.current?.focus();
    wasOpen.current = open;
  }, [open]);

  if (!open) {
    return (
      <div className="worthline">
        <button type="button" className="link" ref={opener} onClick={() => { setFailed(""); setText(plainValue(program.value)); }}>
          Adjust cents per point
        </button>
      </div>
    );
  }

  const value = readValue(text);
  const save = (next: number | null) =>
    start(async () => {
      const done = await setValue(program.id, next).catch(() => ({ ok: false as const, error: NOT_SAVED }));
      if (!done.ok) return setFailed(done.error);
      setText(null);
      onSaved();
    });
  const error = value === null ? BAD_VALUE : failed;
  return (
    <div className="adj">
      <label htmlFor="adj">What {program.shortName} points are worth to you</label>
      <div className="adjrow">
        <input
          className="box" id="adj" ref={input} inputMode="decimal" autoComplete="off" value={text} aria-invalid={error ? true : undefined}
          aria-describedby="adj-note" onChange={(event) => { setText(event.target.value); setFailed(""); }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && value !== null && !busy) save(value);
            if (event.key === "Escape") setText(null);
          }}
        />
        <span>cents per point</span>
      </div>
      <span className="hint">
        {program.publishedValue === null ? "Your own value." : `Frequent Miler says ${cents(program.publishedValue)}, checked ${niceDay(program.publishedOn!)}.`}
      </span>
      <span id="adj-note" className="err" role="status">{error}</span>
      <div className="acts" style={{ margin: "4px 0 0" }}>
        <button type="button" className="btn" disabled={value === null || busy} onClick={() => value !== null && save(value)}>Save value</button>
        <button type="button" className="link" disabled={busy} onClick={() => setText(null)}>Cancel</button>
        {program.publishedValue !== null && program.value !== program.publishedValue && (
          <button type="button" className="link" disabled={busy} onClick={() => save(null)}>Use Frequent Miler&apos;s value</button>
        )}
      </div>
      <span className="hint">Used for every new {program.shortName} check, and for your balance.</span>
    </div>
  );
}
