import { useLayoutEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Reveal the active item without moving the page or taking keyboard focus. */
export function useActiveStrip<T extends HTMLElement>(value: string | null) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const strip = ref.current;
    const active = strip?.querySelector<HTMLElement>('[aria-selected="true"], [aria-current="true"]');
    if (!strip || !active) return;
    const reveal = () => {
      const box = strip.getBoundingClientRect();
      const item = active.getBoundingClientRect();
      if (item.left < box.left || item.right > box.right) {
        strip.scrollLeft += item.left - box.left - Math.max(0, (box.width - item.width) / 2);
      }
      if (item.top < box.top || item.bottom > box.bottom) {
        strip.scrollTop += item.top - box.top - Math.max(0, (box.height - item.height) / 2);
      }
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(strip);
    observer.observe(active);
    return () => observer.disconnect();
  }, [value]);
  return ref;
}

export interface TabItem {
  value: string;
  label: ReactNode;
  badge?: ReactNode;
  /** A vertical rule before the tab, setting it apart from the ones on its left. */
  separated?: boolean;
}

export function Tabs({
  items,
  value,
  onChange,
  className,
}: {
  items: TabItem[];
  value: string;
  onChange: (next: string) => void;
  className?: string;
}) {
  const strip = useActiveStrip<HTMLDivElement>(value);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const go = (next: string) => {
    onChange(next);
    buttons.current.get(next)?.focus();
  };
  const move = (delta: number) => {
    const index = items.findIndex((item) => item.value === value);
    if (index < 0) return;
    // Wrapping, which is what the pattern specifies: from the last one, -> returns to the
    // first.
    go(items[(index + delta + items.length) % items.length].value);
  };

  return (
    <div
      ref={strip}
      role="tablist"
      // `max-w-full` plus the scroller is what keeps six tabs usable on a phone without
      // making the pill span the width of a desktop: it still shrinks to its content, it
      // simply stops growing past the parent and scrolls sideways from there.
      className={cn(
        "inline-flex max-w-full items-center gap-1 overflow-x-auto border-b border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
      // The roles were here without any of the behaviour they promise. Someone navigating
      // by keyboard expects the arrows to move between tabs, and instead had to Tab
      // through all of them to reach the content: a role that lies is worse than no role,
      // because the screen reader announces a contract that does not exist.
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          move(1);
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          move(-1);
        } else if (event.key === "Home") {
          event.preventDefault();
          go(items[0].value);
        } else if (event.key === "End") {
          event.preventDefault();
          go(items[items.length - 1].value);
        }
      }}
    >
      {items.map((item) => [
        item.separated ? (
          <span
            key={`${item.value}-rule`}
            aria-hidden="true"
            className="mx-1 h-5 w-px shrink-0 self-center bg-border"
          />
        ) : null,
        <button
          key={item.value}
          type="button"
          ref={(node) => {
            if (node) buttons.current.set(item.value, node);
            else buttons.current.delete(item.value);
          }}
          role="tab"
          aria-selected={value === item.value}
          // Only the active tab is in the tab order; the rest are reached with the arrows.
          // That is the other half of the pattern, and without it a bar of six tabs is
          // six stops before the content.
          tabIndex={value === item.value ? 0 : -1}
          onClick={() => onChange(item.value)}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 min-h-11 whitespace-nowrap border-b-2 px-3 py-2 text-body font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            value === item.value
              ? "border-attention text-attention"
              : "border-transparent text-muted-foreground hover:bg-sunk hover:text-foreground",
          )}
        >
          {item.label}
          {item.badge}
        </button>,
      ])}
    </div>
  );
}

/** A count beside a tab's label: a quiet figure (DESIGN.md 7.3). Nothing while unknown. */
export function TabCount({ n }: { n: number | null | undefined }) {
  return typeof n === "number" ? <span className="nums text-small text-muted-foreground">{n}</span> : null;
}
