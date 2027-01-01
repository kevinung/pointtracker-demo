import { useSyncExternalStore } from "react";
import { localDay } from "@/lib/dates";
import { sampleState, type State } from "./data";
import type { Change } from "./changes";

// The demo has no server. Everything stays in this browser, and "Start over" brings the sample data back.

const KEY = "pointtracker-demo-v1";
const sample = () => sampleState(localDay(new Date()));

function load(): State {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return JSON.parse(saved) as State;
  } catch {
    // Storage is blocked or unreadable, so start from the sample data.
  }
  return sample();
}

let state = load();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useDemo = () => useSyncExternalStore(subscribe, () => state);

export type Outcome = { ok: true; state: State } | { ok: false; error: string };

export function apply(change: (state: State) => Change): Outcome {
  const outcome = change(state);
  if (outcome.ok && outcome.state !== state) {
    state = outcome.state;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // Without storage, changes last until the page is closed.
    }
    listeners.forEach((listener) => listener());
  }
  return outcome;
}

export function startOver() {
  state = sample();
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored.
  }
  listeners.forEach((listener) => listener());
}
