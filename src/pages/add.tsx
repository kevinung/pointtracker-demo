import { AddProgram } from "@/components/add-program";
import type { Program } from "@/lib/types";
import { Link } from "@/router";

export function AddPage({ programs }: { programs: Program[] }) {
  return (
    <main className="in page">
      <Link className="link" href="/balances">Back to balances</Link>
      <h1 style={{ marginTop: 6 }}>Add a program</h1>
      <AddProgram programs={programs.filter((p) => p.balance === null)} />
    </main>
  );
}
