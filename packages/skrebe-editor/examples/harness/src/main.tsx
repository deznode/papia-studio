import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

// The two imports an external embedder makes — nothing else. The second one is
// the FR-009 contract: a bare consumer gets a styled editor from the package's
// own compiled, `.skrebe-editor`-scoped stylesheet (no skrebe-web globals, no
// Tailwind config in this app).
import "@papia/skrebe-editor/styles.css";
import { App } from "./App";

// React.StrictMode double-invokes effects in dev — keeping it on is deliberate:
// it exercises NFR-4 (the controller must be correct under strict-mode double
// invocation; no effect runs persistence twice).
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
