import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import { App } from "@/app/App";
import { registerServiceWorker } from "@/registerSW";
import "@/styles/globals.css";

registerServiceWorker();

const app = <App />;

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {import.meta.env.VITE_DEPLOY_TARGET === "github-pages" ? <HashRouter>{app}</HashRouter> : <BrowserRouter>{app}</BrowserRouter>}
  </React.StrictMode>
);
