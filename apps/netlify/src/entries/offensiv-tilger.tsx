import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "../styles/werkstatt.css";
import { OffensivTilgerPage } from "../pages/OffensivTilgerPage";

const el = document.getElementById("root")!;
const app = (
  <React.StrictMode>
    <OffensivTilgerPage />
  </React.StrictMode>
);

if (el.hasChildNodes()) {
  hydrateRoot(el, app);
} else {
  createRoot(el).render(app);
}
