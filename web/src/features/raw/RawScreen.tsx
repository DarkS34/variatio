import { ArrowRight, ScanText } from "lucide-react";

import { continueLabel, STAGE_KICKER, WayOn } from "@/components/StageGate";
import { Button, buttonVariants } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/lib/i18n";
import { Link } from "@/lib/router";
import { STEPS, nextStepOf, stepNumber } from "@/lib/steps";
import type { RawKind } from "@/lib/types";
import { useCanEdit, useFeatures } from "@/state/auth";
import { useEngineOffline, useRaw } from "@/state/queries";

import { useStartAllTranscriptions, useTranscriptionSummary } from "./queries";
import { SlotCard } from "./SlotCard";

/** Show both document origins; transcription is optional, not a gate. */
export function RawScreen() {
  const { t, plural } = useT();
  const raw = useRaw();
  const canEdit = useCanEdit();
  const offline = useEngineOffline();
  const startAll = useStartAllTranscriptions();

  const slots = raw.data?.slots ?? [];
  const summary = useTranscriptionSummary(slots);

  if (raw.isLoading) {
    return (
      <div className="space-y-7">
        <Skeleton className="h-24" />
        <div className="grid gap-7 lg:grid-cols-2">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  if (!raw.data) {
    return (
      <Alert tone="danger" title={t("raw.unreadable")}>
        <p>{t("raw.noApi")}</p>
      </Alert>
    );
  }

  // Only the origins that hold something: an empty slot has nothing to transcribe, and one
  // already at work answers 409 — which `useStartAllTranscriptions` swallows per slot so
  // the other still starts.
  const stocked: RawKind[] = slots
    .filter((slot) => slot.files.length > 0)
    .map((slot) => slot.kind);

  const blocked = !canEdit ? t("build.readOnly") : offline ? offline : null;

  return (
    <div className="space-y-7">
      {/* The header and the way on, on one line: the title on the left, and on the right —
          where the header left half the screen empty — the button that leaves the step,
          under the eye on arrival and not below every document. It stands on the ground
          like the title beside it, with no block of its own. Below `lg` it goes under the
          title, still above the origins. */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-8">
        <header className="min-w-0 space-y-2">
          {/* The same header as the other steps: ordinal, title, explanation.
              This screen does not go through `StageGate` — it writes no artifact and nobody
              approves it — so it repeats the shape by hand, and the ORDINAL is what puts it
              on the path: it is step 1 even though it is not a stage. The title is
              deliberately not `text-display`, or one of the steps would be the only one
              shouting. */}
          <p className={STAGE_KICKER}>{t("nav.stepNumber", { n: stepNumber(0), total: STEPS.length })}</p>
          <h1 className="font-display font-expanded text-display">{t("nav.step.raw")}</h1>
          <p className="max-w-[55ch] text-body text-muted-foreground">{t("raw.screenIntro")}</p>
        </header>

        {/* `stocked` holds back until both readings have landed, so this does not flash
            during the first second of a load and then change its mind. Not while something
            runs: a building stage offers no way on either. */}
        {summary.stocked && !summary.running ? <RawClosing done={summary.done} /> : null}
      </div>

      {summary.running ? (
        <Alert tone="info" title={t("transcribe.runningTitle")}>
          <p>{t("transcribe.runningNote")}</p>
        </Alert>
      ) : summary.todo > 0 ? (
        <section className="flex flex-col items-start gap-3 bg-sunk p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
          <div className="min-w-0 space-y-1">
            <h2 className="text-heading">{plural("transcribe.todoTitle", summary.todo)}</h2>
            <p className="text-small text-muted-foreground">{t("transcribe.notAGate")}</p>
          </div>
          <Button
            size="lg"
            variant={summary.stocked ? "ghost" : "attention"}
            className={summary.stocked ? "max-w-full shrink-0 whitespace-normal px-2 text-attention hover:bg-card" : "max-w-full whitespace-normal"}
            disabled={Boolean(blocked) || startAll.isPending}
            title={blocked ?? undefined}
            onClick={() => startAll.mutate(stocked)}
          >
            {startAll.isPending ? <Spinner /> : <ScanText />}
            {t("transcribe.startAll")}
          </Button>
        </section>
      ) : null}

      {startAll.isError ? (
        <p className="text-small text-destructive">{(startAll.error as Error).message}</p>
      ) : null}

      {/* Each origin as tall as what it holds (user's request, 2026-10-08): stretched to the
          taller one, the shorter card ended in a band of nothing under its last document. An
          empty origin keeps the drop zone's own floor (`SlotDropzone`'s `fill`). */}
      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-2">
        {slots.map((slot) => (
          <SlotCard key={slot.kind} slot={slot} extensions={raw.data.supported_extensions} />
        ))}
      </div>
    </div>
  );
}

/** Continuing does not require a separate transcription run. */
function RawClosing({ done }: { done: boolean }) {
  const { t } = useT();
  const next = nextStepOf(null, useFeatures());
  return (
    <WayOn caption={t(done ? "raw.done.title" : "raw.next.title")}>
      <Link to={next.path} className={buttonVariants({ variant: "attention", size: "xl" })}>
        {continueLabel(next, t)}
        <ArrowRight />
      </Link>
    </WayOn>
  );
}
