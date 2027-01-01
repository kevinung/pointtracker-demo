import { describe, type Expiration } from "@/lib/expiration";
import { useToday } from "./use-today";

export function Expires({ expiration }: { expiration: Expiration }) {
  const { text, soon } = describe(expiration, useToday());
  return <span className={`c3 small ${soon ? "soon" : "muted"}`}>{text}</span>;
}
