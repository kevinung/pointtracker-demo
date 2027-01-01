import { useEffect, useState } from "react";
import { History } from "@/components/history";
import { Nav } from "@/components/nav";
import { WorthIt } from "@/components/worth-it";
import { programsIn } from "@/demo/changes";
import type { State } from "@/demo/data";
import { startOver, useDemo } from "@/demo/store";
import { AddPage } from "@/pages/add";
import { BalancesPage } from "@/pages/balances";
import { NotFound } from "@/pages/not-found";
import { ProgramPage } from "@/pages/program";
import { go, usePath } from "@/router";

function Page({ path, state }: { path: string; state: State }) {
  const programs = programsIn(state);
  if (path === "/") return <WorthIt programs={programs} />;
  if (path === "/history") return <History checks={state.checks} />;
  if (path === "/balances") return <BalancesPage programs={programs} />;
  if (path === "/balances/add") return <AddPage programs={programs} />;
  const program = programs.find((p) => path === `/balances/${p.id}`);
  const account = program && state.accounts[program.id];
  return account ? <ProgramPage key={program.id} program={program} ledger={account.ledger} /> : <NotFound />;
}

export function App() {
  const path = usePath();
  const state = useDemo();
  const [round, setRound] = useState(0);
  useEffect(() => { window.scrollTo(0, 0); }, [path, round]);

  function reset() {
    startOver();
    setRound(round + 1);
    go("/");
  }

  return (
    <div className="app">
      <header className="top">
        <div className="in">
          <span className="brand">PointTracker</span>
          <Nav path={path} />
          <span className="sample">
            <span>Demo<span className="wide"> with made-up data</span></span>
            <button type="button" className="link" onClick={reset}>Start over</button>
          </span>
        </div>
      </header>
      <Page key={round} path={path} state={state} />
      <footer className="in foot small muted">
        The balances and bookings are made up, and your changes stay in this browser. Point values come
        from <a href="https://frequentmiler.com/rrv/">Frequent Miler</a>. This demo isn&apos;t connected to any loyalty program.
      </footer>
    </div>
  );
}
