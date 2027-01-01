export type Form = { what: string; cash: string; points: string; due: string; missed: string; cap: string };
export const BLANK: Form = { what: "", cash: "", points: "", due: "", missed: "", cap: "" };

export type Example = { label: string; programId: string; form: Form };
export const EXAMPLES: [Example, ...Example[]] = [
  { label: "Good flight", programId: "american", form: { ...BLANK, what: "Flight to Seattle", cash: "450", points: "25,000", due: "12", missed: "1,900" } },
  { label: "Poor hotel deal", programId: "marriott", form: { ...BLANK, what: "Night in Nashville", cash: "420", points: "62,000" } },
  { label: "Not enough points", programId: "hyatt", form: { ...BLANK, what: "Night in New York", cash: "480", points: "24,000" } },
  { label: "Buy the rest", programId: "hilton", form: { ...BLANK, what: "Four nights in Maui", cash: "600", points: "100,000" } },
  { label: "Close call", programId: "united", form: { ...BLANK, what: "Flight to Boston", cash: "400", points: "30,000", due: "5.60" } },
  { label: "High fees", programId: "american", form: { ...BLANK, what: "Flight to Toronto", cash: "180", points: "10,000", due: "195" } },
];
