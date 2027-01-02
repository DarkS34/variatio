import { useRef } from "react";

import { useActiveStrip } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

/** One tab of a `TabStrip`: the value it chooses, its label and its count. */
export interface TabStripItem<T extends string> {
  value: T;
  label: string;
  /** Drawn beside the label when above zero; zero and unknown draw nothing. */
  count?: number;
}

/**
 * The ids that tie the tab `value` of the strip `strip` to the panel it shows.
 *
 * A screen that draws its panels passes the same `strip` to `TabStrip` as `id` and gives
 * each panel `panel` as its id and `tab` as its `aria-labelledby`.
 */
export function tabIds(strip: string, value: string): { tab: string; panel: string } {
  return { tab: `${strip}-tab-${value}`, panel: `${strip}-panel-${value}` };
}

/**
 * A row of tabs under a screen's header, each with an optional count, that tie each tab to
 * the panel it shows (`tabIds`).
 *
 * Arrows, Home and End move the choice and the focus with it; only the chosen tab is in the
 * tab order.
 */
export function TabStrip<T extends string>({
  items,
  value,
  onChange,
  label,
  id,
  className,
}: {
  items: TabStripItem<T>[];
  value: T;
  onChange: (next: T) => void;
  /** What the row of tabs is, for a screen reader: the screen's own title reads well. */
  label: string;
  /** Names each tab and the panel it controls (`tabIds`); without it the tabs name none. */
  id?: string;
  className?: string;
}) {
  const strip = useActiveStrip<HTMLDivElement>(value);
  const buttons = useRef(new Map<T, HTMLButtonElement>());

  const go = (next: T) => {
    onChange(next);
    buttons.current.get(next)?.focus();
  };
  const move = (delta: number) => {
    const index = items.findIndex((item) => item.value === value);
    if (index < 0) return;
    go(items[(index + delta + items.length) % items.length].value);
  };

  return (
    <div
      ref={strip}
      role="tablist"
      aria-label={label}
      className={cn(
        "inline-flex max-w-full items-center gap-1 overflow-x-auto border-b border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") move(1);
        else if (event.key === "ArrowLeft") move(-1);
        else if (event.key === "Home") go(items[0].value);
        else if (event.key === "End") go(items[items.length - 1].value);
        else return;
        event.preventDefault();
      }}
    >
      {items.map((item) => {
        const chosen = item.value === value;
        const ids = id ? tabIds(id, item.value) : null;
        return (
          <button
            key={item.value}
            ref={(node) => {
              if (node) buttons.current.set(item.value, node);
              else buttons.current.delete(item.value);
            }}
            type="button"
            role="tab"
            id={ids?.tab}
            aria-controls={ids?.panel}
            aria-selected={chosen}
            tabIndex={chosen ? 0 : -1}
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 min-h-11 whitespace-nowrap border-b-2 px-3 py-2 text-body font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              chosen ? "border-attention text-attention" : "border-transparent text-muted-foreground hover:bg-sunk hover:text-foreground",
            )}
          >
            {item.label}
            {/* The count as the other tabs write theirs: a quiet figure beside the name. */}
            {item.count ? <span className="nums text-small text-muted-foreground">{item.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
