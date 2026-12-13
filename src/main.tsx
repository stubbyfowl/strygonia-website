import { createRoot } from "react-dom/client";
import { Analytics } from "@vercel/analytics/react";
import App from "./App.tsx";
import { analyticsAllowed } from "./components/CookieBanner";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <>
    <App />
    <Analytics beforeSend={(event) => (analyticsAllowed() ? event : null)} />
  </>,
);
