import { fileURLToPath, URL } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

import { mermaidSubset } from "./vite/mermaid-subset";

const APP = "/src/main.tsx";
const FALLBACK = "/src/landing/standalone.tsx";

/** The application's own `index.html` with another entry, so the two never drift apart. */
function fallbackEntry(): Plugin {
  return {
    name: "variatio:fallback-entry",
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        if (!html.includes(APP)) throw new Error(`index.html no longer loads ${APP}`);
        return html.replace(APP, FALLBACK);
      },
    },
  };
}

// The landing and the demo with no server behind them, for `worker/index.ts`. Never `dist/`,
// which is what the API serves. Everything hangs from `/fallback/` so that no file of this
// build shares an address with one of the installation's.
export default defineConfig({
  base: "/fallback/",
  plugins: [react(), tailwindcss(), mermaidSubset(), fallbackEntry()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: { outDir: "dist-fallback/fallback" },
});
