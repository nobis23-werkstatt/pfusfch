import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "../styles/werkstatt.css";
import { HomePage } from "../pages/HomePage";

const el = document.getElementById("root")!;
const app = (
  <React.StrictMode>
    <HomePage />
  </React.StrictMode>
);

if (el.hasChildNodes()) {
  hydrateRoot(el, app);
} else {
  createRoot(el).render(app);
}
