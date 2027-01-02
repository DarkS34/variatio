import { useQueryClient } from "@tanstack/react-query";
import { LayoutGrid, LockKeyhole, Library, Network, Wrench } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";

import { COUNTER_BOX, StepCounter } from "@/components/StepCounter";
import { Lockup } from "@/components/ui/logo";
import { FunctionMark } from "@/components/ui/function-mark";
import { FUNCTION_TONE } from "@/components/ui/tone";
import { AccountMenu } from "@/features/auth/AccountMenu";
import { WorkspaceSwitcher } from "@/features/workspaces/WorkspaceSwitcher";
import { Link, useRouter } from "@/lib/router";
import {
  FUNCTIONS_PATH,
  STEPS,
  STUDENT_READS,
  doorsGrouped,
  stepBusy,
  stepNumber,
  stepStates,
  usesFor,
  type Door,
  type Reading,
  type StepState,
} from "@/lib/steps";
import type { StageState } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useFeatures, useHasWorkspace, useIsStudent } from "@/state/auth";
import {
  keys,
  useHealth,
  useInvalidateChain,
  useMaintenance,
  usePipeline,
  useRaw,
  useStream,
} from "@/state/queries";
import { runStore } from "@/state/runStore";
import { useTranscriptionSummary } from "@/features/raw/queries";
import { useT, type Key } from "@/lib/i18n";

const STATE_KEY: Record<StepState, Key> = {
  done: "nav.state.done",
  now: "nav.state.now",
  later: "nav.state.later",
};

/** Keep the step state in the accessible name, and show activity while work runs. */
function StepPill({
  step,
  state,
  n,
  active,
  title,
  busy = false,
}: {
  step: (typeof STEPS)[number];
  state: StepState;
  n: string;
  active: boolean;
  title?: string;
  /** Work running on this step right now: the wheel, and "Construyendo" / "Leyendo" under the name. */
  busy?: boolean;
}) {
  const { t } = useT();
  return (
    <Link
      to={step.path}
      title={title ?? t(step.labelKey)}
      aria-current={active ? "page" : undefined}
      className={cn(PILL, active && ACTIVE)}
    >
      <span
        className={cn(
          PILL_NAME,
          state === "later" ? "text-muted-foreground" : "text-foreground",
          state === "now" ? "font-semibold" : "font-medium",
        )}
      >
        <StepCounter state={state} n={n} busy={busy} />
        {t(step.labelKey)}
      </span>
      <span
        className={cn(
          busy ? PILL_WORD : "sr-only",
          busy && "text-foreground",
          !busy && state === "done" && "text-settled",
          !busy && state === "now" && "text-attention",
          !busy && state === "later" && "text-muted-foreground",
        )}
      >
        {busy
          ? t(step.artifact === null ? "nav.state.reading" : "nav.state.building")
          : t(STATE_KEY[state])}
      </span>
    </Link>
  );
}

const PILL =
  "relative flex min-h-11 shrink-0 flex-col justify-center border-b-[3px] border-transparent px-2 py-1 transition-colors hover:bg-sunk focus-visible:outline-offset-[-2px]";
const ACTIVE = "border-attention text-attention";
const PILL_NAME = "flex items-center gap-1.5 whitespace-nowrap text-small";
const PILL_WORD = "flex items-center gap-1 pl-[28px] text-micro";

/**
 * One door of the second phase: what you do with the construction once it is closed.
 *
 * An ICON where a step has its number, because the doors have no order between them.
 * All are gated on the whole construction being closed, which is why they sit under a
 * caption of their own rather than among the steps.
 *
 * While the construction is open a door is half off and answers no click: a `span` and not
 * a link, the reason in its `title`. A URL typed by hand still lands on `ChainGate`, which
 * names the stage in the way, so nothing is lost by the bar refusing. The name is centred
 * in a pill of the steps' own height, so nothing in the row moves when the doors open.
 *
 * Every door carries the one colour of the functions (`--function`, since 2026-11-04 the four
 * alike: `ui/tone.ts`) in its figure (`FunctionMark`), locked or not: the tint says "this is a
 * different kind of thing" than a step, and the figure says which function it is. What a
 * student reads of the construction is no function: its icon stays in ink.
 */
function DoorPill({
  door,
  icon: Icon,
  active,
  open,
  disabledReason,
}: {
  /** A door of `USES`, or what a student reads of the construction, drawn the same way and
   *  no door. */
  door: Door | Reading;
  /** A reading's icon; a door's figure is its function's (`FunctionMark`). */
  icon?: ComponentType<{ className?: string; strokeWidth?: number }>;
  active: boolean;
  /** Whether the whole construction is closed, which is what opens every door at once. */
  open: boolean;
  disabledReason?: string | null;
}) {
  const { t } = useT();
  // A door of `USES` is a function; a reading of the construction is not.
  const fn = "access" in door;
  const face = PILL;
  const body = (
    <>
      <span
        className={cn(
          PILL_NAME,
          "font-medium",
          open ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {!open ? (
          <span className={COUNTER_BOX} aria-hidden><LockKeyhole className="size-4" /></span>
        ) : fn ? (
          <FunctionMark door={door.key} locked={!open} />
        ) : Icon ? (
          <span className={COUNTER_BOX}>
            <Icon className="size-4" strokeWidth={2.25} />
          </span>
        ) : null}
        {t(door.labelKey)}
      </span>
      {open ? null : (
        <span className="sr-only">{disabledReason ?? t("nav.state.later")}</span>
      )}
    </>
  );
  if (!open) {
    return (
      <span
        role="link"
        aria-disabled="true"
        title={disabledReason ?? t(door.labelKey)}
        className={cn(face, "cursor-default hover:bg-transparent")}
      >
        {body}
      </span>
    );
  }
  return (
    <Link
      to={door.path}
      title={t(door.labelKey)}
      aria-current={active ? "page" : undefined}
      className={cn(
        face,
        fn && FUNCTION_TONE.hover,
        active && ACTIVE,
      )}
    >
      {body}
    </Link>
  );
}

/**
 * THE DOORS FOLDED INTO ONE PILL, when they are more than three (`lib/steps.doorsGrouped`;
 * the user's request, 2026-11-04). It leads to «Funciones», where every function is drawn at
 * full size, and it is always a link: while the construction is open that screen says why
 * each function waits.
 *
 * Its word under the name says where you are: the function in use, its name in the
 * functions' colour, or how many there are. It is the chosen pill on «Funciones» and on every
 * function's screen, so the bar never loses which phase you are in.
 */
function FunctionsPill({ doors, path, open }: { doors: Door[]; path: string; open: boolean }) {
  const { t, plural } = useT();
  const current = doors.find((door) => door.path === path);
  const active = path === FUNCTIONS_PATH || current !== undefined;
  return (
    <Link
      to={FUNCTIONS_PATH}
      title={t("functions.title")}
      aria-current={active ? "page" : undefined}
      className={cn(PILL, FUNCTION_TONE.hover, active && ACTIVE)}
    >
      <span className={cn(PILL_NAME, "font-medium", open ? "text-foreground" : "text-muted-foreground")}>
        <span
          aria-hidden
          className={cn(
            COUNTER_BOX,
            open
              ? "bg-[color-mix(in_oklab,var(--function)_16%,transparent)] text-function"
              : "text-muted-foreground",
          )}
        >
          {open ? <LayoutGrid className="size-3.5" /> : <LockKeyhole className="size-3.5" />}
        </span>
        {t("functions.title")}
      </span>
      <span className={cn(PILL_WORD, current ? FUNCTION_TONE.face : "text-muted-foreground")}>
        {current
          ? t(current.labelKey)
          : open
            ? plural("functions.count", doors.length)
            : t("nav.state.later")}
      </span>
    </Link>
  );
}

/**
 * A phase: its pills in a row.
 *
 * No caption since 2026-10-04 (user's request): the numbered steps and the doors say which
 * phase they belong to on their own, and the rule between the two groups keeps them apart.
 * The caption was `aria-hidden`, so nothing a screen reader announced went with it.
 */
function PhaseGroup({
  gap = "tight",
  children,
}: {
  /** `wide` is the doors' 4 px, the rule's own margin; the steps keep 2 px. */
  gap?: "tight" | "wide";
  children: ReactNode;
}) {
  return (
    <div className={cn("flex shrink-0 items-center", gap === "wide" ? "gap-1" : "gap-0.5")}>{children}</div>
  );
}

function NavRule() {
  return <span aria-hidden className="mx-1 h-7 w-px shrink-0 self-center bg-border" />;
}

/** How wide the fade over a cut strip's right edge is, in px: a pill under it is not in sight. */
const FADE_PX = 32;

// What a student reads of the construction carries an icon where a step carries its number.
const READING_ICONS: Record<Reading["key"], ComponentType<{ className?: string; strokeWidth?: number }>> = {
  syllabus: Network,
  bank: Library,
};

/**
 * The path, once, rendered in one of two places.
 *
 * Above `xl` it sits on the header's centre line, between the two flanks, as long as it
 * fits there. Below it, or when it does not fit — three doors beside the three steps,
 * or a long subject name in the switcher — the same navigation moves to a line of its own
 * underneath, where it has the whole width and scrolls sideways if even that is short. What
 * it deliberately does NOT do is collapse into a menu: the bar IS the state of the path,
 * and hiding it behind a button hides the one thing it is for.
 */
function MainNav({
  path,
  stages,
  busy,
  locked,
  rawDone,
  rawWaiting,
  onOverflow,
  className,
}: {
  path: string;
  stages: StageState[];
  /** One flag per step of `STEPS`: whether work is running on it right now. */
  busy: boolean[];
  locked: string | null;
  /** Whether both origins hold documents and every one is read: "paso 1 hecho". */
  rawDone: boolean;
  /** What is still untranscribed, or null. A hint on step 1 and never a gate. */
  rawWaiting: string | null;
  /** Told whether the pills overflow the strip, scrolled or not: what the copy on the
   *  header's centre line reports, so `AppShell` can hand the bar to the line underneath. */
  onOverflow?: (overflows: boolean) => void;
  className?: string;
}) {
  const { t } = useT();
  // Only the doors this account may open: a function closed to it is not on the bar at all.
  const doors = usesFor(useFeatures());
  const student = useIsStudent();
  const states = stepStates(stages, rawDone);

  // The steps are never folded (2026-10-08): with three of them the bar fits, and where it
  // does not it takes the line under the header whole. It folded into one pill while there
  // were four, with a button to fold it again — a control that hid the path's own state.

  // Whether the strip is cut off on the right, so the fade below can say so. Its scrollbar
  // is hidden on purpose, so without this nothing suggests the row continues. A layout
  // effect, so a bar that does not fit is handed to the other line before the first paint;
  // the two phase groups are observed too, since a font or a language changes their width
  // and not the strip's.
  const strip = useRef<HTMLElement>(null);
  const [cut, setCut] = useState(false);
  const report = useRef(onOverflow);
  report.current = onOverflow;
  useLayoutEffect(() => {
    const el = strip.current;
    if (!el) return;
    const measure = () => {
      setCut(el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
      report.current?.(el.scrollWidth - el.clientWidth > 4);
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const group of el.children) observer.observe(group);
    return () => {
      el.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, [stages.length, locked, rawWaiting, rawDone, doors.length]);

  // The pill of the screen you are on is brought into the strip: on a phone the doors sit
  // past its right edge, and a bar whose current stop is out of sight does not say where
  // you are. Centred, so the fade never covers it; a pill already in clear sight stays put.
  useLayoutEffect(() => {
    const el = strip.current;
    const current = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!el || !current) return;
    const reveal = () => {
      const box = el.getBoundingClientRect();
      const pill = current.getBoundingClientRect();
      if (!box.width || (pill.left >= box.left && pill.right <= box.right - FADE_PX)) return;
      el.scrollLeft += pill.left + pill.width / 2 - (box.left + box.width / 2);
    };
    reveal();
    // The mobile strip can become visible without a navigation (zoom or rotation).
    const observer = new ResizeObserver(reveal);
    observer.observe(el);
    observer.observe(current);
    return () => observer.disconnect();
  }, [path, doors.length, locked, student]);

  return (
    <nav
      ref={strip}
      // Fade only the edge with more destinations.
      style={
        cut
          ? {
              maskImage: `linear-gradient(to right, #000 calc(100% - ${FADE_PX}px), transparent)`,
              WebkitMaskImage: `linear-gradient(to right, #000 calc(100% - ${FADE_PX}px), transparent)`,
            }
          : undefined
      }
      className={cn(
        "min-w-0 items-center overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      <PhaseGroup>
        {student ? (
          // A student's construction is the syllabus and the bank, read: no number, since
          // they walk no path, and closed like the doors until the subject is ready.
          STUDENT_READS.map((reading) => (
            <DoorPill
              key={reading.key}
              door={reading}
              icon={READING_ICONS[reading.key]}
              active={path === reading.path}
              open={locked === null}
              disabledReason={locked === null ? null : t("nav.subjectNotReady")}
            />
          ))
        ) : (
          STEPS.map((step, index) => (
            <StepPill
              key={step.path}
              step={step}
              state={states[index]}
              n={stepNumber(index)}
              active={path === step.path}
              title={step.artifact === null && rawWaiting ? rawWaiting : undefined}
              busy={busy[index]}
            />
          ))
        )}
      </PhaseGroup>

      <NavRule />

      <PhaseGroup gap="wide">
        {doorsGrouped(doors) ? (
          <FunctionsPill doors={doors} path={path} open={locked === null} />
        ) : (
          doors.map((door) => (
            <DoorPill
              key={door.key}
              door={door}
              active={path === door.path}
              open={locked === null}
              disabledReason={student && locked !== null ? t("nav.subjectNotReady") : locked}
            />
          ))
        )}
      </PhaseGroup>
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useT();
  const { path } = useRouter();
  const pipeline = usePipeline();
  const health = useHealth();
  const maintenance = useMaintenance();
  const raw = useRaw();
  const stream = useStream();
  const hasWorkspace = useHasWorkspace();
  const invalidate = useInvalidateChain();
  const queryClient = useQueryClient();
  // Whether the bar overflows the header's centre line. Measured on that copy, which stays
  // laid out — only hidden — while the bar is drawn on the line underneath, so it is also
  // what says when the bar fits there again.
  const [navCut, setNavCut] = useState(false);

  // Not opened while the account is in no workspace: the handshake resolves a membership
  // like every route does, so it would only be refused — and a refusal reads as "la
  // sesión ha caducado", which is the one thing that is not happening here.
  useEffect(() => {
    if (hasWorkspace) runStore.connect();
  }, [hasWorkspace]);

  // A build rewrites the artifact behind every screen, so a finished job invalidates
  // the whole chain, not just the pipeline: otherwise the graph tab keeps showing the
  // KG it read before the build that just replaced it.
  useEffect(() => {
    if (stream.currentJobId === null) invalidate();
    else queryClient.invalidateQueries({ queryKey: keys.pipeline });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stream.currentJobId]);

  const stages = pipeline.data?.stages ?? [];
  // Where work is running right now, for the wheel on the bar. The stream's jobs are what
  // separate a build that is running from one still in the queue.
  const busy = stepBusy(
    stages,
    Object.values(stream.runs).flatMap((run) => (run.job ? [run.job] : [])),
  );

  const offline = health.data && !health.data.available;
  const missingModels = health.data?.models.missing ?? [];

  // Every door is gated by the same condition — the whole chain approved — so the reason
  // is derived once and handed to each pill.
  const locked = (pipeline.data?.generation_unlocked ?? false)
    ? null
    : t("nav.needsApproved");

  // A hint and not a gate — the builds run anyway — so it is a tooltip and never a
  // `disabledReason`. Only asked inside a workspace; with none the queries would 403.
  const rawSlots = raw.data?.slots ?? [];
  const rawSummary = useTranscriptionSummary(hasWorkspace ? rawSlots : []);
  const rawWaiting =
    rawSummary.todo > 0 ? t("nav.rawWaiting", { n: rawSummary.todo }) : null;
  // What "step 1 done" means: both origins hold something and every document is read
  // (`useTranscriptionSummary.stepDone`, 2026-10-12). The builds do not wait for it.
  const rawDone = rawSummary.stepDone;


  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-30 border-b bg-card">
        {/* Three columns, and the middle one is the centre of the header: the flanks are
            `flex-1 basis-0`, so they are always the same width and the nav lands on the
            centre line whatever they contain. The nav is the only item that may shrink,
            being the only one with a scroller to absorb the squeeze.
            The flanks carry NO `min-w-0`, and that is load-bearing: with `min-width: 0`
            they grow to nothing and their contents paint OUTSIDE the box, one flank over
            the other. `min-width: auto` holds each at its own min-content, which is
            bounded — the lockup is fixed and the switcher is `max-w-38` and truncates. */}
        <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center gap-2 px-4 sm:gap-4 sm:px-7">
          {/* `compact` visually hides the wordmark below `lg`. The rule that separates the product's
              name from the subject's is the SWITCHER's own, and goes with it: with nothing
              to switch between there is nothing to separate. */}
          <div className="flex flex-1 basis-0 items-center gap-2 sm:gap-3">
            <Link to="/" className="flex min-h-11 shrink-0 items-center">
              <Lockup compact />
            </Link>

            <WorkspaceSwitcher />
          </div>

          {/* Nothing to navigate without a subject: all six destinations render the same
              "Todavía no tienes ninguna asignatura". `App` already gates the routes; this
              stops the navigation from advertising them. */}
          {hasWorkspace ? (
            <MainNav
              path={path}
              stages={stages}
              busy={busy}
              locked={locked}
              rawWaiting={rawWaiting}
              rawDone={rawDone}
              onOverflow={setNavCut}
              className={cn("hidden xl:flex", navCut && "invisible")}
            />
          ) : null}

          <div className="flex flex-1 basis-0 items-center justify-end gap-1 sm:gap-3">
            <AccountMenu />
          </div>
        </div>

        {/* The same navigation, on its own line, for everything narrower than a laptop and
            for a laptop whose centre line is too short for it. */}
        {hasWorkspace ? (
          <MainNav
            path={path}
            stages={stages}
            busy={busy}
            locked={locked}
            rawWaiting={rawWaiting}
            rawDone={rawDone}
            className={cn("flex px-2", !navCut && "xl:hidden")}
          />
        ) : null}

        {/* Whoever sees this is the account that closed the door — everybody else is
            looking at the notice — so it is a reminder, not a warning. */}
        {maintenance.data?.active ? (
          <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 border-t border-border bg-[color-mix(in_oklch,var(--destructive)_12%,transparent)] px-3 py-1.5 text-center text-small sm:px-4">
            <Wrench className="size-3.5 shrink-0" />
            <span>{t("shell.maintenance")}</span>
            <Link to="/admin" className="font-medium underline underline-offset-4">
              {t("shell.reopen")}
            </Link>
          </div>
        ) : null}

        {/* The consequence goes in the sentence itself: a warning one has to open in order
            to understand is not a warning. */}
        {offline || missingModels.length > 0 ? (
          <div className="flex items-start justify-center gap-1.5 border-t border-border bg-[color-mix(in_oklch,var(--attention)_12%,transparent)] px-3 py-1.5 text-center text-small sm:items-center sm:px-4">
            {/* Neither the host nor the model names belong here: the strip says what does
                not work, and the detail is "Administración → Motor"'s, where one acts. */}
            <span>{offline ? t("shell.engineOffline") : t("shell.missingModels")}</span>
          </div>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-[1392px] min-w-0 flex-1 px-3 pb-10 pt-6 sm:px-[4vw] sm:pt-8 xl:pt-10">
        {children}
      </main>

    </div>
  );
}
