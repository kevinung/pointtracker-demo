import { useSyncExternalStore } from "react";
import { localDay } from "@/lib/dates";

const never = () => () => undefined;

/** Today on the user's own calendar. */
export const useToday = () => useSyncExternalStore(never, () => localDay(new Date()), () => null);
