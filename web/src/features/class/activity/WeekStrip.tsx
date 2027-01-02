import { FileText, MessageCircle, MessageSquare } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent } from "react";

import { weekLabel } from "@/lib/activity";
import { useT } from "@/lib/i18n";
import type { ActivityWeekSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

import type { Measure } from "./WhoWorks";

/**
 * THE HISTORY OF THE CLASS, ONE WEEK PER STOP: the newest on the left, back to the first
 * week anybody did something.
 *
 * Each week carries the figure of the page it is drawn on — exercises, or messages to the
 * tutor — so the course reads at a glance without opening anything, on the tutor's page a dot
 * where its digest is written, and a week with none of it dimmed but kept: a holiday is a gap, not a week that never was. The one open is the
 * sunk tint, never a relief. One tab stop: the arrows move from week to week (Home and End to
 * the ends), and the week moved to is scrolled into sight.
 */
export function WeekStrip({
  weeks,
  current,
  value,
  measure,
  onChange,
}: {
  weeks: ActivityWeekSummary[];
  current: string;
  value: string;
  measure: Measure;
  onChange: (week: string) => void;
}) {
  const tr = useT();
  const { t, plural } = tr;
  const Icon = measure === "messages" ? MessageSquare : measure === "chat" ? MessageCircle : FileText;
  const countKey = measure === "exercises" ? "activity.exercisesN" : "activity.messages";
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const present = weeks.find((week) => week.week === current) ?? null;

  useEffect(() => {
    buttons.current.get(value)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [value]);

  const move = (event: KeyboardEvent<HTMLElement>, index: number) => {
    const target =
      event.key === "ArrowLeft"
        ? index - 1
        : event.key === "ArrowRight"
          ? index + 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? weeks.length - 1
              : null;
    if (target === null || target < 0 || target >= weeks.length) return;
    event.preventDefault();
    onChange(weeks[target].week);
    buttons.current.get(weeks[target].week)?.focus();
  };

  return (
    <nav aria-label={t("activity.weeks")} className="surface p-2">
      <ul className="thin-scroll flex gap-1 overflow-x-auto">
        {weeks.map((week, index) => {
          const chosen = week.week === value;
          const count = (measure === "chat" ? week.chat : week[measure]) ?? 0;
          const empty = count === 0;
          const digest = measure === "messages" && week.digest;
          return (
            <li key={week.week} className="shrink-0">
              <button
                ref={(node) => {
                  if (node) buttons.current.set(week.week, node);
                  else buttons.current.delete(week.week);
                }}
                type="button"
                tabIndex={chosen ? 0 : -1}
                aria-current={chosen ? "true" : undefined}
                title={plural(countKey, count)}
                onClick={() => onChange(week.week)}
                onKeyDown={(event) => move(event, index)}
                className={cn(
                  "relative flex w-36 flex-col items-start border-b-2 px-3 py-2.5 text-left transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  chosen ? "border-attention bg-sunk" : "border-transparent hover:bg-accent",
                )}
              >
                <span
                  className={cn(
                    "flex w-full items-center gap-1.5 text-body font-medium",
                    chosen ? "text-attention" : empty ? "text-muted-foreground" : "text-foreground",
                  )}
                >
                  <span className="truncate">{weekLabel(week, present, t)}</span>
                  {digest ? (
                    <span className="ml-auto size-1.5 shrink-0 rounded-full bg-ink" title={t("activity.week.digest")}>
                      <span className="sr-only">{t("activity.week.digest")}</span>
                    </span>
                  ) : null}
                </span>
                <span className="nums flex items-center gap-1 text-small text-muted-foreground">
                  <Icon className="size-3" aria-hidden />
                  <span aria-hidden>{count}</span>
                  <span className="sr-only">{plural(countKey, count)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
