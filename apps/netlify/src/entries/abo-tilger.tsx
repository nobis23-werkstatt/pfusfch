import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "../styles/werkstatt.css";
import { AboTilgerPage } from "../pages/AboTilgerPage";

const el = document.getElementById("root")!;
const app = (
  <React.StrictMode>
    <AboTilgerPage />
  </React.StrictMode>
);

if (el.hasChildNodes()) {
  hydrateRoot(el, app);
} else {
  createRoot(el).render(app);
}
