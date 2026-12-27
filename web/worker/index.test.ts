import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as module from "./index";

const worker = module.default;
const origin = vi.fn<(request: Request, init?: RequestInit) => Promise<Response>>();
const files = vi.fn(async (url: URL) => new Response(`file ${url.pathname}`));

function visit(path: string, init: RequestInit = { headers: { Accept: "text/html,*/*" } }) {
  const request = new Request(`https://variatio.app${path}`, init);
  return worker.fetch(request, { ASSETS: { fetch: files } }, { passThroughOnException: () => {} });
}

beforeEach(() => void vi.stubGlobal("fetch", origin));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("the doorman", () => {
  it("exports the handler alone: the runtime does not start with anything else", () => {
    expect(Object.keys(module)).toEqual(["default"]);
  });

  it.each([200, 304, 401, 404, 500, 503])("hands over the installation's own %i untouched", async (status) => {
    const answer = new Response(null, { status });
    origin.mockResolvedValue(answer);
    expect(await visit("/")).toBe(answer);
    expect(files).not.toHaveBeenCalled();
  });

  it.each([502, 504, 521, 530])("serves the fallback page when Cloudflare answers %i", async (status) => {
    origin.mockResolvedValue(new Response("error", { status }));
    const page = await visit("/login");
    expect(await page.text()).toBe("file /fallback/");
    expect(page.status).toBe(503);
    expect(page.headers.get("Cache-Control")).toBe("no-store");
    expect(page.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
  });

  it("serves it when the connection fails", async () => {
    origin.mockRejectedValue(new TypeError("no route"));
    expect(await (await visit("/")).text()).toBe("file /fallback/");
  });

  it("serves it when the installation hangs", async () => {
    vi.useFakeTimers();
    origin.mockImplementation(
      (_request, init) =>
        new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted")))),
    );
    const page = visit("/");
    await vi.advanceTimersByTimeAsync(5_000);
    expect((await page).status).toBe(503);
  });

  it("never answers a call of the client with a page", async () => {
    origin.mockImplementation(async () => new Response("error", { status: 530 }));
    const calls: [string, RequestInit][] = [
      ["/api/auth/me", { headers: { Accept: "text/html" } }],
      ["/ws", { headers: { Accept: "text/html" } }],
      ["/assets/index-1.js", { headers: { Accept: "*/*" } }],
      ["/login", { method: "POST", headers: { Accept: "text/html" } }],
    ];
    for (const [path, init] of calls) expect((await visit(path, init)).status).toBe(530);
    expect(files).not.toHaveBeenCalled();
  });

  it("keeps the tab's icon", async () => {
    origin.mockResolvedValue(new Response("error", { status: 530 }));
    const icon = await visit("/favicon.svg", { headers: { Accept: "image/*" } });
    expect(await icon.text()).toBe("file /fallback/favicon.svg");
  });

  it("gives the installation's error when the fallback itself is missing", async () => {
    origin.mockResolvedValue(new Response("tunnel", { status: 530 }));
    files.mockResolvedValueOnce(new Response(null, { status: 404 }));
    expect((await visit("/")).status).toBe(530);
  });
});
