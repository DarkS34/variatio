# AGENTS.md

Guidance for coding agents working in this repository.

**How to read the rules.** This file holds what is true everywhere; each folder with rules
of its own has an `AGENTS.md` beside its code (the index is under *Where the rules live*).
`ARCHITECTURE.md` is the map. The *Rules that do not change without asking* are the user's:
if a request would reverse one, say so and ask before implementing. Numbers quoted are
measurements; re-measure before changing what they justify. Specs and their plans go in
`specs/`, registered in `specs/specs_list.json` (*Flujo SDD*); there is no `plans/` and no
`docs/`. Do not create a `CLAUDE.md`: Claude Code reads
`AGENTS.md` only when there is none.

## Writing to the user

**Write every answer, explanation and detail for the user 80% of the way to ASD-STE100**
(Simplified Technical English). The user asked for this so that the text is clear at first
reading. The language stays Spanish; the STE rules apply to the Spanish text.

- Write short sentences: 20 words at most for an instruction, 25 for a description.
- Put one idea in each sentence, and one topic in each paragraph (six sentences at most).
- Use the active voice and the simple tenses. Say who does what.
- Use one word for one thing. Do not change the term for variety.
- Write an instruction as a command, one action per sentence, in the order of the work.
  Put the condition before the action it controls.
- Prefer common words. Do not use idioms, metaphors or filler.
- Write a technical name (identifier, setting, command) as it is. Explain it the first time
  if the user may not know it.
- Keep the articles and the connectors; do not write telegraphic text. Do not chain more
  than three nouns.
- Use a list for steps and for parallel items.

«80%» means that the rules guide the text but STE's dictionary does not bind it: when a
rule and precision conflict, precision wins. The rule covers what is said to the user in the
conversation (answers, summaries, plans, questions). It does not change code, commit
messages, UI copy or this file, which keep their own conventions.

## Working with agents

The principle: every line of the repo has a human author who can explain it without looking
at the diff. A change the user cannot explain is not finished, even when the tests pass.

- **Implement, do not design.** The user defines abstractions, signatures, module boundaries
  and data models before code is written. When they do not exist, propose them in text and
  wait; do not implement.
- **Plan before code.** For any non-trivial task, say which files change, which decisions are
  taken and which trade-offs are accepted, then wait for explicit approval.
- **Small commits.** One conceptual change per commit, a diff of at most 150 lines excluding
  tests and generated files. A task that does not fit is split, and the agent stops after
  each part.
- **Close with a summary** of 3–5 lines: what was decided, why, what was left out, what the
  user should check. A task without one is not closed.
- **Existing tests are not changed to make them pass.** When a test contradicts the change,
  stop and explain. New tests go in a separate commit.
- **Self-review is not approval.** Approval comes from the user or a second model.
- **The manual zone.** Only `web/`, `migrations/` and `tests/` may be edited on the agent's
  own initiative, under the rules above. Every other path (`variatio/`, `server/` and
  the root files) changes only on an explicit instruction that names the file
  and the change; never on the agent's initiative, never «in passing».
- **Explaining.** When asked to explain, give the data flow, the invariants and the
  trade-offs, not lists of files.
- **Alarm signals.** Name one when it shows: a diff accepted unread, a bug fixed without the
  user knowing its cause, a commit that changes many tests at once, a module whose structure
  the user cannot justify. Then stop: a diff over 150 lines or a session over two hours waits
  for the next day or is split.

The numbers (150 lines, two hours) are a starting point, adjusted after a month of
use, not before (adopted 2026-11-05).

## Flujo SDD

Features are built with a light Spec-Driven Development flow (adopted 2026-12-05). **`specs/`
is the source of truth**: what a feature must do is its spec, how it is built is its approved
plan, and the code follows them, not the reverse.

- `specs/specs_list.json` registers every spec, pending or done: `id`, `spec` (the folder
  name), `description` (concise but detailed), `priority` (`low|medium|high`), `status`,
  `sdd` (`false` for work registered outside the flow), `needs_answers`, `created`, `updated`.
  Only the main session writes it; every command validates it with `python3 -m json.tool`.
- `needs_answers` is `true` while the spec or its plan holds questions only the user can
  answer: a `[BLOQUEANTE]` open question when `/sdd-spec` closes, a non-empty «Preguntas
  bloqueantes» when `/sdd-plan` ends. It returns to `false` once the answers are written into
  the spec; `/sdd-approve` refuses while it is `true`.
- `specs/<name>/` holds `raw_spec.md` (from `specs/_template/spec.md`), `plan.md`, `tasks.md`
  and `verification.md`.

| Phase | Command | Who | Output | `status` |
|---|---|---|---|---|
| 1. Spec | `/sdd-spec <name>` | the main session interviews the user | `raw_spec.md` | `draft` → `pending` |
| 2. Plan | `/sdd-plan <name>` | subagent `sdd-planner`, then **stop** | `plan.md` (`Estado: PENDIENTE DE APROBACIÓN`), `tasks.md` | `planned` |
| 3. Approval | `/sdd-approve <name>` | **the user only** | `Estado: APROBADO` | `approved` |
| 4. Build | `/sdd-build <name>` | `sdd-implementer` → `sdd-verifier`, at most 3 rounds | code, tests, `verification.md` | `done` or `blocked` |

- **The main session is the orchestrator.** Subagents cannot start subagents, so the commands
  (`.claude/skills/sdd-*`) tell the main session how to chain them. The subagents live in
  `.claude/agents/`; a PreToolUse hook (`.claude/hooks/sdd_guard.py`) limits where each one
  writes: the planner only `plan.md` and `tasks.md`, the verifier only `verification.md`, the
  implementer never the spec, the plan, the registry or `.claude/`.
- **Nothing is implemented without an approved plan.** `/sdd-build` refuses unless `plan.md`
  holds the line `Estado: APROBADO`, and only the user runs `/sdd-approve`; no agent changes
  that line on its own. A plan with blocking questions cannot be approved.
- The plan's review is the user's one review point; then the build runs alone. A verifier
  `RECHAZADO` sends its list of failures back to the implementer, which fixes only those;
  after three rejections, or when the implementer stops, the build halts and reports.

How the flow meets *Working with agents*:

- **The manual zone.** An approved `plan.md` is the explicit instruction that names each file
  and its change; the implementer touches no file outside the plan's file table.
- **Small commits.** The planner splits the work into parts of at most 150 lines (tests
  excluded) and puts new tests in tasks of their own. `/sdd-build` does not stop between parts,
  because the plan's approval covers them all. Nobody commits: the commits, one per part with
  the tests apart, and the `version` bump are the user's.
- **Existing tests** are never changed to pass: the implementer stops and explains.
- **Self-review is not approval.** `sdd-verifier` runs on a different model (`sonnet`) from the
  implementer, and it marks FAIL every criterion without evidence.
- The verifier always runs `uv run pytest` and `uv run lint-imports`; when the plan touches
  `web/`, also `pnpm test`, `pnpm exec tsc --noEmit` and `pnpm check:color|ui|i18n|layers`.

## Project

*Knowledge Graph-Guided LLM Content Generator* — TFM (Máster en IA) for adaptive
educational content generation. It generates **learning items** (exercises, problems,
assessment tasks) grounded in a curriculum graph, from three inputs (knowledge graph +
exemplars bank + exemplars profile), over one pipeline serving student-facing exercise
generation and teacher-facing exam generation.

**The domain is education; the subject is a parameter.** Prompts reason about learning
objectives, prior knowledge and cognitive load, never about a particular subject — what is
taught comes from the workspace's `content_context` artifact + the KG. Generalising beyond
education is out of scope; hardcoding a subject is equally a regression.

## Branches

- **`main`** is the complete system and the only branch (2026-10-16: `variatio-vanilla`, the
  library alone, was retired with no tag; ask before bringing a branch back). `uv sync --no-dev`
  without the extras installs the library alone. Production serves a separate worktree,
  `/home/variatio/variatio/prod`; deploying is the user's.

## Commands

Dependency management is **`uv`** (`pyproject.toml` + `uv.lock` + `.python-version`).

- `uv sync` — install (package editable).
- `uv run variatio <transcribe|build|init|generate|all> --workspace SLUG` — the library CLI
  ([cli.py](variatio/cli.py)). `--workspace` is **required**.
  `transcribe` reads raw documents into pages (`--slot corpus|exemplars|all`) and is never
  chained by anything; `build` creates missing artifacts; `init` loads, tags, warms indices;
  `generate` (`-n`, `--concepts`, `--item-type`, `--fixed FIELD=VALUE`, `--omit FIELD`,
  `--curriculum`, `--instructions`); `all` = build missing + init + generate.
- `uv run system [serve|import-instance|export-instance|export-generations|usage|workspaces|create-workspace|db-check|create-user|users|grant|invite|class-link]`
  — API and admin ([server/cli/](server/cli/)). No subcommand means `serve`. `guarded()` wraps
  every command except `db-check`, `serve` and `usage` (which reads a file, not the database).
  `PROG = "system"` matches `pyproject.toml`.
- `uv run pytest` — default `-m 'not corpus and not model'`. Suite split by subsystem under
  `tests/<subsystem>/`, each runnable alone; `conftest.py` and `fixtures/` at the root.
  - **Autouse fixtures exist because the suite runs inside the installation**: they redirect
    the Cerebras ledger, `DATABASE_URL` (throwaway SQLite), `paths.WORKSPACES_DIR` and
    `paths.LOGS_DIR` (session-scoped, because job threads outlive a test), stub Cerebras'
    catalogue, and point the invite-link key at a tmp path. Never let a test touch
    production state.
  - `chain_graph_path` is a three-hop prerequisite chain — the only shape where 1-hop and
    transitive differ.
- `uv run pytest -m corpus` — statistical checks of one real build's artefacts
  (`VARIATIO_MODEL_WORKSPACE`, default `default`; SKIPS when absent). They measure the
  artefact, not the code.
- `uv run pytest -m model` — the admissibility judge against a live Ollama (~17 calls).
- `uv run lint-imports` — the import contracts of `pyproject.toml`; `uv run pytest` runs them too.
- Web: `pnpm test` (vitest), `pnpm exec tsc --noEmit`, `pnpm build`, `pnpm check:color`,
  `pnpm check:ui`, `pnpm check:i18n`, `pnpm check:lazy` (after `pnpm build`),
  `pnpm check:layers` (app → features → components → state → lib; its list only shrinks).

`README.md` says how to run it locally. Deploying a change with a migration or a new
dependency needs `uv sync` and `uv run alembic upgrade head` before the restart.

### Dependencies

- **Licence**: the code is under the PolyForm Noncommercial License 1.0.0 (`LICENSE`, SPDX
  `PolyForm-Noncommercial-1.0.0` in `pyproject.toml` and `web/package.json`). A new dependency
  must allow that: permissive or weak copyleft (MIT, BSD, Apache, ISC, MPL, LGPL, EPL) is
  fine; GPL or AGPL would bind the whole work to its own terms — ask first.
- `dependencies` — runtime pipeline only (httpx, loguru, networkx, numpy, ollama, tqdm,
  json-repair, pydantic). Every name there must be imported by the runtime.
- `[builders]` — Docling (~700 MB), python-pptx, pypdfium2. Imported **lazily**:
  `documents/files.LazyConverter` opens Docling only at `markdown.to_markdown`'s
  `convert()`, and `pypdfium2` only inside `documents/pages/render.py`. Never move those imports
  to module scope. Importing anything under `variatio/` must not import Docling or torch.
- `[server]` — FastAPI, uvicorn, SQLAlchemy/Alembic/psycopg, argon2-cffi, cryptography
  (`server/auth/links.py` only), pypdf (evaluation RAG reader).
- `[dependency-groups] dev` — builders + server.
- **LibreOffice is a system dependency of the builders** (`soffice`, looked up at call time)
  for rasterising EMF/WMF metafiles in Office files. Without it those pictures read as
  `[IMAGEN NO LEGIBLE]`. The document reader of `/raw` uses it too, to export a Word file
  (Writer) or a deck (`libreoffice-impress`) to PDF; without it those documents open as text.

### Runtime prerequisites

`import variatio` is side-effect-free and never reaches `inference/`; every model call of
the API goes through a job; nothing is warmed. The engines, the Cerebras ledger and Ollama are
in `variatio/AGENTS.md`.

## Where the rules live

The hard line: **`artifacts/` holds the instance definition (data), `variatio/` is the code
that produces and consumes it.** `server` imports `variatio`, never the reverse; each function
has a library half in `variatio/functionalities/` and a server half in `server/functionalities/`. The rules of each part are beside it:

- `variatio/AGENTS.md` (library), `variatio/documents/AGENTS.md` (transcription).
- `server/AGENTS.md` (database, subjects, exercises), `server/core/AGENTS.md` (contexts,
  environment, tunnel, the door), `server/auth/AGENTS.md` (identity, roles),
  `server/workspaces/AGENTS.md` (a subject's life and tree), `server/pipeline/AGENTS.md` (the
  build chain, approvals, the construction's jobs), `server/documents/AGENTS.md` (step 1),
  `server/knowledge_graph/AGENTS.md` (step 2), `server/exemplars_bank/AGENTS.md` (step 3),
  `server/classroom/AGENTS.md` (people, groups, links, progress, activity),
  `server/admin/AGENTS.md` (the panel),
  `server/jobs/AGENTS.md` (the queue), `server/functionalities/shared/conversations/AGENTS.md`.
- `variatio/functionalities/AGENTS.md` and one per function: `variatio/functionalities/`
  `evaluation/`, `tutor/` and `chat/`, and `server/functionalities/generation/AGENTS.md`.
- `web/AGENTS.md` and `web/DESIGN.md` (read before any UI change), plus `src/features/bank/`,
  `src/features/class/`, `src/features/admin/`, `src/features/raw/`, `src/consumers/tutor/`,
  `src/landing/`.

## Logging

loguru configured once in `variatio/__init__.py`. **`variatio/` logs in English, but for the tutor's, the chat's and
the evaluation's library halves; those and `server/` log in Spanish.** Format `[scope] Message`, no counters in the bracket, `«…»`
around user text, `'…'` around models/paths. Nothing inside a per-element loop logs at INFO —
use `progress.step(...).tick(detail=…)` or `debug`. A fact is logged by one layer. Only
`docling` is silenced.

## Rules that do not change without asking

These rules are the user's. To change one, ask the user, then edit its line here in the same
commit as the code. A rule has a name, not a number: do not write a new `D-…` anywhere, and
give a reason in words. The numbers still cited in the code and in a folder's `AGENTS.md`
name entries of a retired register (`git show 6698e16:DECISIONS.md`); they bind nothing.

- **Licence.** For now the code is PolyForm Noncommercial 1.0.0. The licence may change and
  the repository may become private; until then a new dependency must allow it
  (*Dependencies*).
- **Models.** Local, open-weight models are the preference, not a prohibition: an engine
  over a commercial API may be added when the user asks for it. The embedder stays
  `qwen3-embedding:4b` until the user says otherwise. *Why:* a new embedder rebuilds every
  index, and the thresholds are calibrated on this one.
- **Privacy.** Every route checks a membership row (viewer/editor/owner). A generated
  exercise and a tutor conversation are private to their author: anyone else gets the 404 of
  a missing one; the installation administrator reads conversations read-only. *Why:* a
  filter is not privacy, and a 403 confirms the id exists.
- **Languages.** For now two prompt sets, `es/` and `en/`, with the same modules and
  signatures (pinned by test); the JSON keys a model emits are never translated. The
  interface language is the account's, the prompt language the workspace's, the language of
  instruction the corpus's. *Why:* the keys are the parsers' grammar.
- **Persisted names.** Setting keys, on-disk names, URLs and job kinds do not follow module
  renames; renames go per importer, never with a global `sed`. *Why:* a renamed key silently
  resets an installation's choice.
- **Layers.** `server` imports `variatio`, never the reverse. Each function has a library
  half and a server half; no function imports another, and what several use is
  `functionalities/shared/` on each side. The boundaries are import-linter contracts
  (`uv run lint-imports`) and `pnpm check:layers`; an exception is named in the contract,
  never added in silence. *Why:* nothing else checks the layers.

## Code conventions

- **Stepdown order**: a function sits above the ones it calls; banners, data classes,
  dunders and anything with a registering decorator (routes!) never move. Measure before
  reordering; a change that does not reduce inversions is churn. `tests/`, `web/`,
  `migrations/` and `db/models.py` are out of scope.
- Every module, class, function and method has a docstring: one imperative sentence (or noun
  phrase), then prose only for invariants, constraints and measured reasons. No
  `Args:`/`Returns:` sections.
- Comments are rare, English, and about one statement; narrative belongs in the folder's
  `AGENTS.md`.
- Spanish survives only in string literals (UI copy, registry `doc=`, server/evaluation logs,
  error messages).
- Built-in generics (`list[str]`, `str | None`), `Callable` from `collections.abc`; no
  `typing` imports. No pandas in core. No multi-LLM validation frameworks or agent graphs.
  Heuristics first, LLM only on genuinely ambiguous input.
- Incremental, surgical changes; no speculative abstractions.

## Notes for working in this repo

- Gitignored: `/raw*`, `.claude/`, `web/node_modules`,
  `web/dist`, `/workspaces/` in full (the repo ships no
  instance), `logs/`, `/.maintenance.json`, `/.invite_link_key` (a secret; back it up
  beside `.env`).
- `config.json` at the root is versioned and holds no secrets; deleting it falls back to
  registry defaults. The measured seconds per unit of the construction steps live in
  `variatio/api/rates/<engine>.json`; an engine with no file shows no time left.
- The working language with the user is Spanish, written as *Writing to the user* says;
  code, identifiers, comments and `variatio/` logs are English.

