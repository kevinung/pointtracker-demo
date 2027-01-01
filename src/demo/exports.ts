import { balancesCsv, checksCsv, historyCsv } from "@/lib/export";
import { exportChecks, exportLedger, listPrograms } from "./store";

const FILES = {
  balances: () => balancesCsv(listPrograms()),
  "past-checks": () => checksCsv(exportChecks()),
  "points-history": () => historyCsv(exportLedger()),
};
export type ExportName = keyof typeof FILES;
export const exportFile = (file: ExportName) => FILES[file]();
