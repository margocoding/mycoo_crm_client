import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import "./components/shared/dashboard/calls/meetings.css";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import CookieNotice from './components/shared/legal/CookieNotice';
import { TOKEN_KEY } from "./api/base.api";
import { hasModalParams, preloadDashboard, preloadOverlays, preloadRoute } from "./routes";

const container = document.getElementById("root")!;
// Страница предрендерена при сборке (scripts/prerender.mjs) — её HTML уже на экране.
const prerendered = container.dataset.prerendered === location.pathname;
const withOverlays = hasModalParams(location.search);

const app = (
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);

function mountCookieNotice() {
  // Уведомление зависит от localStorage, поэтому живёт в отдельном корне вне гидрации.
  const host = document.createElement("div");
  container.after(host);
  ReactDOM.createRoot(host).render(
    <React.StrictMode>
      <CookieNotice />
    </React.StrictMode>,
  );
}

function whenIdle(task: () => void) {
  if ("requestIdleCallback" in window) window.requestIdleCallback(task, { timeout: 4000 });
  else setTimeout(task, 2000);
}

function start() {
  if (prerendered && !withOverlays) {
    ReactDOM.hydrateRoot(container, app);
  } else {
    ReactDOM.createRoot(container).render(app);
  }
  mountCookieNotice();
  void preloadOverlays().catch(() => undefined);
  // Вошедшему пользователю кабинет понадобится почти наверняка — подгружаем его заранее.
  let signedIn = false;
  try { signedIn = Boolean(localStorage.getItem(TOKEN_KEY)); } catch { /* Хранилище недоступно. */ }
  if (signedIn) whenIdle(() => { void preloadDashboard().catch(() => undefined); });
}

preloadRoute(location.pathname, withOverlays).then(start, start);
