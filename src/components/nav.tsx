import { Link, usePathname } from "@/router";

const TABS = [["/", "Worth it?"], ["/balances", "Balances"], ["/convert", "Convert"], ["/buy", "Buy"], ["/history", "History"]] as const;

export function Nav() {
  const path = usePathname();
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
