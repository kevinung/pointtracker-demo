import { Link } from "@/router";

const TABS = [["/", "Worth it?"], ["/balances", "Balances"], ["/history", "History"]] as const;

export function Nav({ path }: { path: string }) {
  return (
    <nav className="nav" aria-label="Main">
      {TABS.map(([href, name]) => (
        <Link key={href} href={href} className="tab" aria-current={(href === "/" ? path === "/" : path.startsWith(href)) ? "page" : undefined}>
          {name}
        </Link>
      ))}
    </nav>
  );
}
