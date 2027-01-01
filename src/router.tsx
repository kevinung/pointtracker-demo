import { useSyncExternalStore, type ComponentProps } from "react";

// Addresses after a # work from any folder or web host, with no server setup.

const current = () => window.location.hash.slice(1) || "/";
const subscribe = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};

export const usePath = () => useSyncExternalStore(subscribe, current);
export const go = (path: string) => { window.location.hash = path; };
export const Link = ({ href, ...rest }: ComponentProps<"a"> & { href: string }) => <a href={`#${href}`} {...rest} />;
