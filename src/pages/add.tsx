import { Link } from "@/router";
import { AddProgram } from "@/components/add-program";
import { listAllPrograms } from "@/demo/store";

export function AddPage() {
  return (
    <main className="in page">
      <Link className="link" href="/balances">Back to balances</Link>
      <h1 style={{ marginTop: 6 }}>Add a program</h1>
      <AddProgram programs={listAllPrograms().filter((p) => p.balance === null)} />
    </main>
  );
}
