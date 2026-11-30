import "@cogwork/ui/globals.css";
import { ThemeProvider } from "@cogwork/ui/components/theme-provider";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./app";
import { reportRendererError } from "./features/report-error";

// Anything that escapes React (async callbacks, event handlers, rejected promises) still reaches
// node logs, so a silent renderer failure isn't invisible on the main side.
window.addEventListener("error", (event) =>
  reportRendererError(event.error ?? event.message, "window.error"),
);
window.addEventListener("unhandledrejection", (event) =>
  reportRendererError(event.reason, "unhandledrejection"),
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>,
);
