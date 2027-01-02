import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { RawSlot } from "@/lib/types";
import { SlotCard } from "./SlotCard";

const view = vi.hoisted(() => ({ edit: true, error: false }));
vi.mock("@/state/auth", () => ({ useCanEdit: () => view.edit }));
vi.mock("@/state/queries", () => ({ keys: {} }));
vi.mock("@/lib/api", () => ({ api: {} }));
vi.mock("@/components/ui/confirm", () => ({ useConfirm: () => async () => false }));
vi.mock("@/lib/i18n", () => ({ useT: () => ({ t: (k: string) => k, plural: (k: string) => k }) }));
vi.mock("./DocumentReader", () => ({ DocumentReader: () => null }));
vi.mock("./SlotTranscription", () => ({ TranscriptionBadge: () => null, RunningBlock: () => null }));
vi.mock("./queries", () => ({
  useTranscribeRun: () => null, useTranscribing: () => false,
  useTranscription: () => ({ isError: view.error, data: { documents: [] } }),
}));

function panel(count: number, edit: boolean, error = false) {
  Object.assign(view, { edit, error });
  const files = Array.from({ length: count }, (_, n) => ({
    name: "notes-" + n + ".pdf", bytes: 42, modified: 0, extension: "pdf",
  }));
  const slot: RawSlot = { kind: "corpus", label: "", purpose: "", feeds: [], path: "", exists: true, files, bytes: 42 * count };
  const card = h(SlotCard, { slot, extensions: [".pdf"] });
  return renderToStaticMarkup(h(QueryClientProvider, { client: new QueryClient() }, card));
}

describe("document panel", () => {
  it("has one keyboard upload target and no empty table", () => {
    const html = panel(0, true);
    expect(html.match(/role="button" tabindex="0"/g)).toHaveLength(1);
    expect(html).not.toContain("<thead");
  });

  it("offers bulk selection only for multiple editable documents", () => {
    expect(panel(2, true).match(/role="checkbox"/g)).toHaveLength(3);
    expect(panel(1, true)).not.toContain('role="checkbox"');
    const readonly = panel(2, false);
    expect(readonly).toContain("notes-1.pdf");
    expect(readonly).not.toContain('role="checkbox"');
    expect(readonly).not.toContain('type="file"');
  });

  it("does not mistake a failed status request for an empty list", () => {
    expect(panel(2, true, true)).toContain("transcribe.unreadable");
  });
});
