/* Серверный рендер публичных страниц при сборке (см. scripts/prerender.mjs). */
import React from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import App from "./App";
import { preloadRoute } from "./routes";
import { FAQ } from "./components/shared/landing/PricingFaq";
import { PRIVATE_PAGE, PUBLIC_PAGES, SITE_NAME, SITE_URL, OG_IMAGE, homeStructuredData } from "./seo/meta";

export { PRIVATE_PAGE, PUBLIC_PAGES, SITE_NAME, SITE_URL, OG_IMAGE };

export async function render(url: string) {
  await preloadRoute(new URL(url, SITE_URL).pathname, true);
  return renderToString(
    <React.StrictMode>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </React.StrictMode>,
  );
}

export function structuredData(path: string) {
  return path === "/" ? homeStructuredData(FAQ) : null;
}
