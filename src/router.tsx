import { useSyncExternalStore, type ComponentProps } from "react";

// Addresses after a # work from any folder or web host, with no server setup.

const read = () => window.location.hash.slice(1) || "/";
let current = read();

const subscribe = (listener: () => void) => {
  const changed = () => {
    current = read();
    listener();
  };
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
};

/** The address after the #, with anything after a ? in it. */
export const useAddress = () => useSyncExternalStore(subscribe, () => current);
export const usePathname = () => useAddress().split("?")[0]!;

/** Changes the address without opening a page again. */
export const replaceAddress = (address: string) => window.history.replaceState(null, "", `#${address}`);

// Screens show saved changes by themselves, so there is nothing to refresh.
const router = { push: (address: string) => { window.location.hash = address; }, refresh: () => undefined };
export const useRouter = () => router;

export const Link = ({ href, ...rest }: ComponentProps<"a"> & { href: string }) => <a href={`#${href}`} {...rest} />;
