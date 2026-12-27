import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

// The same faces `main.tsx` loads, and before `index.css` for the same reason.
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ensureCatalogue, localeStore } from "@/lib/i18n";
import { RouterProvider } from "@/lib/router";

import { FallbackSite } from "./FallbackSite";
import "@/index.css";

/**
 * The entry of the fallback site (`pnpm build:fallback`), which Cloudflare serves while the
 * installation does not answer (`worker/index.ts`). No session and no `AuthGate` around it:
 * there is no server to ask.
 */
void ensureCatalogue(localeStore.getSnapshot()).then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <RouterProvider>
        <ErrorBoundary>
          <FallbackSite />
        </ErrorBoundary>
      </RouterProvider>
    </StrictMode>,
  );
});
