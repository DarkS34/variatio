import { Check, Pencil } from "lucide-react";
import { useId, type ReactNode } from "react";

import { CARD_CHOICE, CARD_CHOSEN } from "@/components/ui/choice";
import { InfoHint } from "@/components/ui/hint";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";

/** Share a minimum size but allow long labels and enlarged text to reflow. */
export const CHOICE_CARD = cn(CARD_CHOICE, "min-h-24 min-w-0 p-3 wrap-anywhere");
export const CHOICE_CHOSEN = CARD_CHOSEN;

/**
 * One question of the form: open while it is being answered, one line once it is.
 *
 * The collapsed line is not decoration — it is what keeps four questions on screen at
 * once without four cards' worth of chrome, so going back to change the concepts costs
 * one click and no scrolling.
 */
export function FormStep({
  index,
  title,
  hint,
  optional = false,
  open,
  answered,
  summary,
  onOpen,
  children,
}: {
  index: number;
  title: string;
  hint?: ReactNode;
  optional?: boolean;
  open: boolean;
  answered: boolean;
  summary: ReactNode;
  onOpen: () => void;
  children: ReactNode;
}) {
  const { t } = useT();
  const id = useId();
  const names = [
    `${id}-title`,
    optional ? `${id}-optional` : null,
    open ? null : `${id}-summary`,
  ].filter(Boolean) as string[];

  return (
    <section
      className={cn(
        // The open step is the block; a step ahead or behind has no frame at all.
        "min-w-0 p-1 transition-colors duration-100 sm:p-2",
        open ? "surface" : "border-b border-border",
      )}
    >
      {/* THE WHOLE ROW OPENS THE STEP, AND THE (i) IS NOT PART OF IT. It used to be — an
          `InfoHint` nested inside this button — which is invalid HTML, stuttered the step's
          accessible name ("1 ¿Qué tipo de ítem? ¿Qué tipo de ítem?") and, because the click
          reached the header underneath, made tapping the (i) navigate the form instead of
          explaining it. On a touch screen `onClick` is the only way to read a hint at all,
          so that was the one path guaranteed to interrupt itself.

          An overlay button keeps both: the row stays one big target, and the hint is a
          sibling that sits above it and takes its own clicks. */}
      <div className="group relative">
        <button
          type="button"
          onClick={onOpen}
          aria-expanded={open}
          aria-labelledby={names.join(" ")}
          className={cn(
            "absolute inset-0 transition-colors duration-100",
            !open && "hover:bg-accent/40",
          )}
        />

        <div className="pointer-events-none relative flex min-h-12 w-full items-center gap-2.5 px-2 py-2.5 text-left sm:px-3">
          {/* The ordinal stays and the check goes BESIDE it: a mark replacing the number
              leaves a half-filled form reading "✓ · 2 · ✓ · 4 · 5", where the steps that
              keep a number no longer describe a sequence. A number that disappears is not an
              ordinal, so "answered" is additive — the tint plus a check on the corner. */}
          <span
            className={cn(
              "relative flex size-7 shrink-0 items-center justify-center text-small font-semibold nums transition-colors",
              open ? "bg-attention-fill text-attention-fill-foreground" : "bg-sunk text-muted-foreground",
            )}
          >
            {index}
            {answered && !open ? (
              <span className="absolute -bottom-0.5 -right-0.5 flex size-3 items-center justify-center bg-ink text-ink-foreground">
                <Check className="size-2 stroke-[4]" />
              </span>
            ) : null}
          </span>

          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-1.5">
              <span
                id={`${id}-title`}
                className={cn("text-body font-semibold wrap-anywhere", !open && !answered && "text-muted-foreground")}
              >
                {title}
              </span>
              {optional ? (
                <span
                  id={`${id}-optional`}
                  className="rounded bg-muted px-1.5 py-0.5 text-micro font-condensed uppercase text-muted-foreground"
                >
                  {t("common.optional")}
                </span>
              ) : null}
              {hint ? <InfoHint label={title}>{hint}</InfoHint> : null}
            </span>
            {!open ? (
              <span
                id={`${id}-summary`}
                className="mt-0.5 block truncate text-small text-muted-foreground"
              >
                {summary}
              </span>
            ) : null}
          </span>

          {!open ? (
            <Pencil className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-attention" />
          ) : null}
        </div>
      </div>

      {open ? <div className="animate-fade-in space-y-4 px-2 pb-3 sm:px-3">{children}</div> : null}
    </section>
  );
}
