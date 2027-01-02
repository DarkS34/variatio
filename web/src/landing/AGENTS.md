# AGENTS.md — `web/src/landing/` — the landing and the demo

Read the root `AGENTS.md` first.
Read `web/AGENTS.md` and `web/DESIGN.md` first.

## The landing (`web/src/landing/`)

What a visitor WITHOUT a session sees at `/` (the user's decision, 2026-10-12): what the
system is, how it works, a demo of the application, and the way in — registration closed,
entry by invitation, «Entrar» leading to the login form at `/login` (`AuthGate.LOGIN_PATH`;
with a session `/login` redirects to `/`, and the login form has «Volver a la portada»).
With a session `/` is still the application's redirect to the current step: no dashboard.
A module of its own, like `consumers/evaluation/` and `consumers/tutor/`: its strings in `landing/i18n/`
(`landing.*`), fetched only by a visitor (`check:lazy` lists it in `LAZY`), in Spanish and
English. The names the application already has (steps, door, phases) are the core's keys.

- **`/` is decided by ONE reading, never a live query** (`AuthGate.Front`): the session and
  the door are asked once before anything mounts; a 401 with the door open draws the
  landing, anything else hands over to `Guarded` as before, and an account the cache
  already knows skips the reading. A live session query beside the landing would be
  answered by the demo's server (below) and log the visitor in as its teacher.
- **The header's links** (`landing/sectionNav.ts`, the user's report of 2026-10-12: they
  "scrolled wrong" and the last never arrived): a link brings its section's HEAD to rest
  24 px under the header (`scroll-margin-top: 88px` = `HEADER_PX` + `REST_PX`); the last linked
  section (the demo) and what follows it fill a window at least, the room they lack given
  to the FOOTER (measured; given to the section, it opened a hole between the demo and the
  band on a tall window), so it arrives like the rest; the mark is the last section past a
  reading line, or the last of all at the page's foot (`sectionAt`, tested), and it is
  HELD on the link pressed until the smooth scroll ends. A page opened on `/#demo` goes
  there once laid out and again once the type has loaded.
- **The page (Cobalto).** Explain how the course is organised before the example. Give chat,
  Socratic tutoring and practice equal weight. Keep the hero's one filled attention link to
  the demo. Account access is by invitation. Language and theme use the shared stores.
- **The illustration is local.** Four mounted tab panels (Python, Physics, Biology, Language)
  keep their own selection and focus. Each offers three concepts, two formats and six variants.
  Notes choose the topic; the exam chooses the format. The same selection yields question,
  answers and solution. The answer at index zero is correct before shuffling for display.
  No model call, no automatic carousel. Swiping the prompt has a bounded range, with buttons
  for equivalent keyboard access. The hero, explainer and example styles live in `landing.css`;
  use the shared semantic tokens, not the standalone prototype's styles.
- **The demo is a page of its own, `/demo`** (`landing/DemoPage`; the user's request,
  2026-10-12: framed inside the landing it was too small to read). Public — `AuthGate`
  answers it before the session is read, so no live query of the page meets the demo's
  transport — and the application fills the window under one slim sunk bar that is the
  demo's: «Portada», its name, «Cargando los documentos de ejemplo…» while they arrive (or
  «Añadir documentos de ejemplo» should the visitor delete them), «Reiniciar», «Ir a
  «Generar ejercicios»», the language.
  `/demo?start=generate` opens it with the construction closed. The router's path is the
  address without its query (`router.pathOf`): with it, the link matched no route and
  landed on the login form (the user's report, 2026-10-13). The landing's «Demo»
  section only presents it: a short statement and the two ways in.
- **The landing and the demo outlive the installation** (the user's request, 2026-12-27). A
  Cloudflare Worker (`web/worker/index.ts`, `web/wrangler.jsonc`) stands in front of
  `variatio.app`: it passes every request to the installation and, only when a PAGE gets no
  answer, serves the fallback site. An error the application itself writes (a 500, a 503) and
  the maintenance screen pass as they are. The site is `pnpm build:fallback`
  (`vite.fallback.config.ts` → `dist-fallback/`, entry `landing/standalone.tsx`): the landing
  under a strip that says the application is not available, the demo, and that notice alone
  for every other address (`landing/FallbackSite`). Its files live under `/fallback/`, which
  never reaches the installation. The Worker writes the page's security headers, which repeat
  `server/core/middleware.py`: change both together.
- **The demo draws the REAL screens over a server in memory** (the user's requirement,
  2026-10-12: faithful to the real design, never a drawing of it). `landing/demo/DemoFrame`,
  sized by the page that holds it,
  mounts `App` — the shell, the bar, the three steps and «Generar ejercicios» — under its
  own `QueryClient`, `lib/router.MemoryRouterProvider`, toasts and confirmations, and swaps
  three things of the client while it is on screen, all put back on unmount:
  the transport (`lib/api.setTransport`, which the upload goes through too),
  the run store's source (`runStore.drive`: no socket; events come from `ingest`) and the
  tab's workspace (`workspaceStore`). Only the workspace is restored on `pagehide` and
  resumed on `pageshow`. Pending requests must stay local. Nothing reaches the wire. The swap is a layout effect
  and the children mount after it; a world is made per mount and «Reiniciar» is a new key.
- **The frame contains the application**: its box carries a transform (the containing
  block of every `fixed` thing inside), and full-screen overlays — `Dialog`, the
  `ConceptSelector` — portal into `ui/overlay.OverlayRoot` when one is provided, else
  `document.body`. Hints and a unit's menu keep `document.body`: they are placed in window
  coordinates. A same-origin `iframe` would need the server to allow a frame, and it refuses
  every one (`frame-ancestors 'none'`, `X-Frame-Options: DENY`): the demo leaves that as is.
- `landing/demo/world.ts` is the state and every answer (`/api/*` shapes read off a real
  installation on 2026-10-12, `landing/demo/api.ts` the route table), `jobs.ts` the
  simulated jobs — the same events, steps and payloads as the handlers and the builders,
  seconds instead of minutes — and `data/*.json` the sample subject (lorem ipsum, by the
  user's request; JSON so the copy lint does not read it) plus the server's own sentences
  and labels (`server.json`, `steps.json`, `plans.json`). Two presets: `fresh`, a new
  subject — both origins EMPTY and nothing built, so the bar opens on step 1 «Te toca
  ahora» — and `ready` (the construction closed, the door open, every document read). **The sample documents come in by themselves** (`world.arrive`, the user's request
  of 2026-10-12: «los usuarios solo tienen que esperar»): half a second after the frame
  mounts, one every 250 ms; once per world, finished after a stop half way. Step 1 stays
  «Te toca ahora» until the visitor presses «Procesarlos todos ahora» (the user's choice) and
  the reading ends, as in the application. Should the
  visitor delete them, the demo's bar offers them again (`world.addSamples`), outside the
  application, which stays as it is; a file the visitor drops on an origin works too and
  never leaves the browser. The world tells its listeners (`world.subscribe`) of every
  change of the documents, and the frame reads the application's queries again on it.
- **The pace is one table** (`jobs.ts` `PACE`, milliseconds per job, spread over its ticks
  by `every`): a visitor waits seconds — the user's request, the same day: «acelera las
  cargas, es una demo». Measured then: a slot's reading 1.2 s, the syllabus with its
  descriptions 2.3 s, the types 1.0 s, the bank's whole collection 1.9 s, three exercises
  1.9 s (from 5.1, 11.6, 3.6, 9.5 and 13.2 s); `pace.test.ts` pins upper bounds. A job starts
  120 ms after it is queued and every answer takes 20 ms (`api.ts` `LATENCY`).
- The features are closed in the demo's session (no tutor, no evaluation), and so is the
  class page (`features.class: false`, read by `featuresOf` — only a literal `false` closes
  it and no server sends one: «Mi clase» leaves the menu, `/class` is «not found», and the
  demo's listing sends no `people`, so a subject row offers no «Clase · N alumnos»; the
  user's request, 2026-10-13). A route the demo does not answer is a 404, as an older API
  would be.
