import { X } from "lucide-react";
import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";
import { Button } from "./button";
import { useModalFocus } from "./focus";
import { useOverlayRoot } from "./overlay";
import { useT } from "@/lib/i18n";

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  actions,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** Controls drawn between the title and the close button, for a dialog that pages
   *  through several things (the evaluation's reading view). */
  actions?: ReactNode;
  className?: string;
}) {
  const { t } = useT();
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useModalFocus(open, panel, onClose);

  const root = useOverlayRoot();
  if (!open) return null;

  // A confirmation can cover another dialog. Neither of the document-level focus
  // traps should handle the same key: the lower one would pull Tab back to its panel
  // and Escape would dismiss both. Keep native tab order inside the upper panel.
  const isolateNestedKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" && event.key !== "Tab") return;
    const current = event.currentTarget;
    const layers = root.querySelectorAll('[aria-modal="true"]');
    if (layers.length < 2 || layers[layers.length - 1] !== current) return;
    event.stopPropagation();
    if (event.defaultPrevented) return;
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    const controls = Array.from(current.querySelectorAll<HTMLElement>(
      "button, input, select, textarea, a[href], [tabindex]",
    )).filter((el) => el.tabIndex >= 0 && !el.matches(":disabled") && el.offsetParent !== null);
    const first = controls[0] ?? current;
    const last = controls[controls.length - 1] ?? current;
    if (event.target === (event.shiftKey ? first : last) || event.target === current) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={isolateNestedKeys}
        tabIndex={-1}
        className={cn(
          // On a phone it is a sheet off the bottom edge and not a card floating in the
          // middle: with 16 px of margin either side there is nothing to float over, and
          // the bottom is where the thumb already is. `max-h` leaves the top of the screen
          // visible so it still reads as something laid ON the page.
          "relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-block bg-popover text-popover-foreground shadow-overlay animate-fade-in sm:max-h-[85dvh] sm:max-w-2xl sm:rounded-block",
          className,
        )}
      >
        <header className="flex items-start justify-between gap-3 border-b border-border p-3 sm:gap-4 sm:p-4">
          <div className="min-w-0">
            <h2 id={titleId} className="break-words text-title">
              {title}
            </h2>
            {description ? (
              <p className="mt-1 text-small text-muted-foreground">{description}</p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {actions}
            <Button variant="ghost" size="icon" onClick={onClose} aria-label={t("common.close")}>
              <X />
            </Button>
          </div>
        </header>
        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">{children}</div>
        {footer ? (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border p-3 sm:p-4">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>,
    root,
  );
}
