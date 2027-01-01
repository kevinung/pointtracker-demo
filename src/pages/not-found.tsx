import { Link } from "@/router";

export function NotFound() {
  return (
    <main className="in page">
      <h1>Page not found</h1>
      <p className="muted empty">There&apos;s nothing at this address.</p>
      <Link className="link" href="/">Go to Worth it?</Link>
    </main>
  );
}
