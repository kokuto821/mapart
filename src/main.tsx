import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app/App";
import "./index.css";
import {
  applyInitialUrlState,
  requestInitialGeolocation,
  startUrlSync,
} from "./app/url";

const initial = applyInitialUrlState(window.location.search);
if (initial.needsGeolocation) requestInitialGeolocation();
startUrlSync();

const root = document.getElementById("root");
if (!root) throw new Error("#root not found");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
