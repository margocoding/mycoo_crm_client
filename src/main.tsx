import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import CookieNotice from './components/shared/legal/CookieNotice';

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <CookieNotice />
    </BrowserRouter>
  </React.StrictMode>,
);
