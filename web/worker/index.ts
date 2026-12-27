/**
 * THE DOORMAN OF variatio.app: the installation's answer, or the fallback site without one.
 *
 * Only a page and its icon have a fallback. Everything else passes untouched: a call of the
 * client must see the failure, not a page.
 */

interface Env {
  /** The files of `pnpm build:fallback`. */
  ASSETS: { fetch(url: URL): Promise<Response> };
}

interface Context {
  passThroughOnException(): void;
}

/**
 * How long a page waits for the installation, up to the answer's headers. Not exported: the
 * runtime takes every export of this module for a handler and refuses to start.
 */
const PATIENCE_MS = 5_000;

const ICONS = ["/favicon.svg", "/favicon-dark.svg"];

/** The headers of `server/core/middleware.py`, less the socket's origin: this site opens none. */
const PAGE_HEADERS = {
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; " +
    "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Strict-Transport-Security": "max-age=15552000; includeSubDomains",
  // Never kept: a reload must find the installation as soon as it is back.
  "Cache-Control": "no-store",
  "Content-Type": "text/html; charset=utf-8",
};

export default {
  async fetch(request: Request, env: Env, context: Context): Promise<Response> {
    context.passThroughOnException();
    const { pathname } = new URL(request.url);
    const icon = ICONS.includes(pathname);
    if (!icon && !isPage(request, pathname)) return fetch(request);

    const answer = await ask(request);
    if (answer && !isDown(answer.status)) return answer;

    const file = await env.ASSETS.fetch(new URL(icon ? `/fallback${pathname}` : "/fallback/", request.url));
    if (!file.ok) return answer ?? new Response("Variatio is not available.", { status: 503 });
    if (icon) return file;
    // 503 and not 200: a search engine or a monitor must not take this for the application.
    return new Response(request.method === "HEAD" ? null : file.body, { status: 503, headers: PAGE_HEADERS });
  },
};

/** Whether a browser is opening an address, as against the client calling the API. */
function isPage(request: Request, pathname: string): boolean {
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  if (/^\/(api|ws)(\/|$)/.test(pathname)) return false;
  return (request.headers.get("Accept") ?? "").includes("text/html");
}

/** The installation's answer, or null when it gives none in time. */
async function ask(request: Request): Promise<Response | null> {
  const patience = new AbortController();
  const timer = setTimeout(() => patience.abort(), PATIENCE_MS);
  try {
    return await fetch(request, { signal: patience.signal });
  } catch {
    return null;
  } finally {
    // Cleared at the headers, so a long body is never cut.
    clearTimeout(timer);
  }
}

/** Cloudflare's own codes for an origin or a tunnel it cannot reach; the application sends none. */
function isDown(status: number): boolean {
  return status === 502 || status === 504 || (status >= 520 && status <= 530);
}
