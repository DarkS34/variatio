import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";

// The client's stores read the tab when they load; node has none.
vi.hoisted(() => {
  const held = new Map<string, string>();
  const storage = {
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, value: string) => void held.set(key, value),
    removeItem: (key: string) => void held.delete(key),
  } as unknown as Storage;
  globalThis.sessionStorage ??= storage;
  globalThis.localStorage ??= storage;
  const listeners = { addEventListener: () => {}, removeEventListener: () => {} };
  Object.assign(globalThis, {
    window: globalThis,
    location: { search: "", pathname: "/" },
    matchMedia: () => ({ matches: false, ...listeners }),
    document: { documentElement: { dataset: {}, lang: "" }, ...listeners },
  });
});

import { localeStore } from "@/lib/i18n";
import { MemoryRouterProvider } from "@/lib/router";

import { FallbackSite } from "./FallbackSite";
import { es } from "./i18n/es";

const at = (initialPath: string) =>
  renderToStaticMarkup(createElement(MemoryRouterProvider, { initialPath, children: createElement(FallbackSite) }));

beforeAll(() => localeStore.adopt("es"));

describe("the fallback site", () => {
  it("draws the landing under the strip that says the application is away", () => {
    const html = at("/");
    expect(html).toContain(es["landing.offline.strip"]);
    expect(html).toContain(es["landing.hero.title"]);
  });

  it("draws the demo at its own address", () => {
    expect(at("/demo")).toContain(`aria-label="${es["landing.demo.frame"]}"`);
  });

  it.each(["/login", "/invite", "/raw"])("says so, with a way to retry, at %s", (path) => {
    const html = at(path);
    expect(html).toContain(es["landing.offline.title"]);
    expect(html).toContain(es["landing.offline.retry"]);
    expect(html).not.toContain(es["landing.hero.title"]);
  });
});
