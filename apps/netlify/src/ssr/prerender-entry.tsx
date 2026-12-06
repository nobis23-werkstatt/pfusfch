import React from "react";
import { renderToString } from "react-dom/server";
import { HomePage } from "../pages/HomePage";
import { AboTilgerPage } from "../pages/AboTilgerPage";
import { OffensivTilgerPage } from "../pages/OffensivTilgerPage";
import { renderSeoHeadHtml, type RouteKey } from "../seo/meta";

export const ROUTES_TO_PRERENDER: RouteKey[] = ["/", "/abo-tilger", "/offensiv-tilger"];

export function renderRoute(route: RouteKey): { appHtml: string; headHtml: string } {
  const headHtml = renderSeoHeadHtml(route);
  let element: React.ReactElement;

  switch (route) {
    case "/abo-tilger":
      element = <AboTilgerPage />;
      break;
    case "/offensiv-tilger":
      element = <OffensivTilgerPage />;
      break;
    case "/":
    default:
      element = <HomePage />;
      break;
  }

  return {
    appHtml: renderToString(element),
    headHtml,
  };
}
