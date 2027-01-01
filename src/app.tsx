import { useEffect, useState } from "react";
import { Bonuses } from "@/components/bonuses";
import { BuyProgram } from "@/components/buy-program";
import { BuyPrograms } from "@/components/buy-programs";
import { ByProgram } from "@/components/by-program";
import { Deals } from "@/components/deals";
import { History } from "@/components/history";
import { ImportExport } from "@/components/import-export";
import { Nav } from "@/components/nav";
import { Purchases } from "@/components/purchases";
import { WorthIt } from "@/components/worth-it";
import { getBuying, getTransfers, listAllPrograms, listCheckKeys, listChecks, listDestinations, listImports, startOver, useDemo } from "@/demo/store";
import { localDay } from "@/lib/dates";
import { listingOf } from "@/lib/price-list";
import { AddPage } from "@/pages/add";
import { BalancesPage } from "@/pages/balances";
import { NotFound } from "@/pages/not-found";
import { ProgramPage } from "@/pages/program";
import { useAddress, useRouter } from "@/router";

function Page({ address }: { address: string }) {
  useDemo();
  const today = localDay(new Date());
  const [path = "/", search] = address.split("?");
  const query = new URLSearchParams(search);
  const [, section, id] = path.split("/");
  const program = query.get("program");
  const to = query.get("to");

  switch (path) {
    case "/": return <WorthIt key={program} data={getBuying()} destinations={listDestinations()} start={program} serverToday={today} />;
    case "/history": return <History checks={listChecks()} />;
    case "/convert": return <ByProgram key={to} data={getTransfers(today)} start={to} serverToday={today} />;
    case "/convert/bonuses": return <Bonuses data={getTransfers(today)} serverToday={today} />;
    case "/buy": return <Deals data={getBuying()} serverToday={today} />;
    case "/buy/programs": return <BuyPrograms data={getBuying()} serverToday={today} />;
    case "/buy/purchases": return <Purchases data={getBuying()} serverToday={today} />;
    case "/balances": return <BalancesPage today={today} />;
    case "/balances/add": return <AddPage />;
    case "/balances/import": return <ImportExport programs={listAllPrograms()} logged={listCheckKeys()} imports={listImports()} />;
  }
  if (section === "balances" && id && path === `/balances/${id}`) return <ProgramPage key={id} id={id} />;
  if (section === "buy" && id && path === `/buy/${id}` && listingOf(id)) {
    return <BuyProgram key={id} data={getBuying()} id={id} savedOffer={query.get("saved") === "offer"} serverToday={today} />;
  }
  return <NotFound />;
}

/** The bonuses and deals are real ones from the past, so these screens say that their dates aren't. */
const SampleDates = () => (
  <div className="in dates">
    <p className="notice">
      <span><b>Sample dates.</b> These offers are from December 2026, with their end dates moved. Don&apos;t buy or convert based on them.</span>
    </p>
  </div>
);

export function App() {
  const address = useAddress();
  const router = useRouter();
  const [round, setRound] = useState(0);
  useEffect(() => { window.scrollTo(0, 0); }, [address, round]);

  function reset() {
    startOver();
    setRound(round + 1);
    router.push("/");
  }

  return (
    <div className="app">
      <header className="top">
        <div className="in">
          <span className="brand">PointTracker</span>
          <Nav />
          <span className="sample">
            <span>Demo<span className="wide"> with made-up data</span></span>
            <button type="button" className="link" onClick={reset}>Start over</button>
          </span>
        </div>
      </header>
      {/^\/(convert|buy)\b/.test(address) && <SampleDates />}
      <Page key={round} address={address} />
      <footer className="in foot small muted">
        The balances and bookings are made up, and your changes stay in this browser. Bonus and deal dates are samples. Point values
        come from <a href="https://frequentmiler.com/rrv/">Frequent Miler</a>, and conversion rates from
        the <a href="https://github.com/borski/travel-hacking-toolkit">Travel Hacking Toolkit</a>. This demo isn&apos;t connected to any loyalty program.
      </footer>
    </div>
  );
}
