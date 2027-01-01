import "@fontsource-variable/schibsted-grotesk";
import "./styles.css";
import "./demo/demo.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { moveDeals } from "./demo/sample-dates";
import { localDay } from "./lib/dates";

moveDeals(localDay(new Date()));
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
