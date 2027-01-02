import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";
import { ensureCatalogue, localeStore } from "@/lib/i18n";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { authKeys } from "@/state/auth";
import { keys } from "@/state/queries/keys";

import { AdminScreen } from "./AdminScreen";

vi.hoisted(() => {
  const storage: Storage = {
    length: 0,
    getItem: () => null,
    key: () => null,
    setItem() {},
    removeItem() {},
    clear() {},
  };
  globalThis.sessionStorage ??= storage;
  globalThis.localStorage ??= storage;
});

/** Render the panel before the engine answers, with a known session and maintenance state. */
function panel(admin: boolean, closed = false) {
  const client = new QueryClient();
  client.setQueryData(authKeys.me, { user: { is_admin: admin } });
  client.setQueryData(keys.adminOverview, { accounts: [], workspaces: [] });
  client.setQueryData(keys.adminMaintenance, { active: closed, message: "", since: null });
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(ToastProvider, null, createElement(AdminScreen)),
    ),
  );
}

describe.each(["es", "en"] as const)("administration in %s", (language) => {
  const copy = language === "es" ? es : en;

  it("keeps all five tabs in order and one tab in the focus order", async () => {
    await ensureCatalogue(language);
    localeStore.adopt(language);
    const tabs = [...panel(true).matchAll(/<button [^>]*role="tab"[^>]*>(.*?)<\/button>/g)];
    expect(tabs.map(([, label]) => label)).toEqual([
      copy["admin.tab.engine"],
      copy["admin.tab.config"],
      copy["admin.tab.accounts"],
      copy["admin.tab.workspaces"],
      copy["admin.tab.functions"],
    ]);
    tabs.forEach(([tag], index) => {
      expect(tag).toContain(`aria-selected="${index === 0}"`);
      expect(tag.toLowerCase()).toContain(`tabindex="${index === 0 ? 0 : -1}"`);
    });
  });

  it("keeps maintenance separate from navigation in either state", async () => {
    await ensureCatalogue(language);
    localeStore.adopt(language);
    for (const closed of [true, false]) {
      const html = panel(true, closed);
      const header = html.match(/<header[^>]*>(.*?)<\/header>/s)?.[1] ?? "";
      expect(header).toContain('role="switch"');
      expect(header).toContain(`aria-label="${copy["maint.title"]}"`);
      expect(header).toContain(`aria-checked="${closed}"`);
      expect(header).toContain(copy[closed ? "maint.stateClosed" : "maint.stateOpen"]);
      expect(header).not.toContain('role="tab"');
    }
  });

  it("exposes neither administration nor maintenance controls to a non-admin", async () => {
    await ensureCatalogue(language);
    localeStore.adopt(language);
    const html = panel(false);
    expect(html).toContain(copy["admin.notAdmin"]);
    expect(html).not.toContain('role="tab"');
    expect(html).not.toContain('role="switch"');
  });
});
