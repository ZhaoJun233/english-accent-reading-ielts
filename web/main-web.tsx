import { spaceQueryClient } from "@hatch/space-sdk/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AuthGate } from "./auth";
import { ErrorBoundary } from "../client/src/ui";
import "../client/src/theme.css";

const rootEl = document.querySelector<HTMLElement>("[data-generated-space-root]");
if (!rootEl) throw new Error("missing generated space root element");

createRoot(rootEl).render(
  <StrictMode>
    <ErrorBoundary root>
      <QueryClientProvider client={spaceQueryClient}>
        <div className="hatch-space-root" data-hatch-space-root>
          <AuthGate />
        </div>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
