import { Check, CircleAlert, Copy, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { useT } from "@/lib/i18n";

/** A credential handed over by hand: the link, the warning, and a copy button. */
export function CopyLink({
  link,
  onDismiss,
  children,
}: {
  link: string;
  /** Put the link away. A credential stays on screen only while it is wanted. */
  onDismiss?: () => void;
  children: React.ReactNode;
}) {
  const { t } = useT();
  return (
    // Held in a well, as everything a block holds that is not a row of data: a frame of its
    // own here was the panel's last bordered box (2026-10-07).
    <div className="well space-y-2 p-4">
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 text-body">{children}</p>
        {onDismiss ? (
          <Button
            variant="ghost"
            size="icon-sm"
            title={t("common.close")}
            aria-label={t("common.close")}
            onClick={onDismiss}
          >
            <X />
          </Button>
        ) : null}
      </div>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-md bg-sunk px-2.5 py-2 font-mono text-small">
          {link}
        </code>
        <CopyButton text={link} />
      </div>
    </div>
  );
}

/** Only acknowledge a completed write. Clipboard access may be missing or denied. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Put some text on the clipboard and say so for a moment.
 *
 * `compact` drops the word for the rows of a batch, where twenty «Copiar» one under another
 * are a column of noise and the icon already says it; the name stays for the screen reader.
 */
export function CopyButton({
  text,
  label,
  compact = false,
  className,
}: {
  text: string;
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  const { t } = useT();
  const [status, setStatus] = useState<"idle" | "pending" | "copied" | "failed">("idle");
  const writing = useRef(false);
  const pending = status === "pending";
  const name = label ?? t("acc.copy");
  const feedback = {
    idle: "",
    pending: t("stream.inProgress"),
    copied: t("acc.copied"),
    failed: t("action.copyFailed"),
  }[status];

  useEffect(() => {
    if (status !== "copied" && status !== "failed") return;
    const timer = window.setTimeout(() => setStatus("idle"), status === "copied" ? 1500 : 4000);
    return () => window.clearTimeout(timer);
  }, [status]);

  async function copy() {
    if (writing.current) return;
    writing.current = true;
    setStatus("pending");
    const success = await copyText(text);
    writing.current = false;
    setStatus(success ? "copied" : "failed");
  }

  return (
    <>
      <Button
        type="button"
        size={compact ? "icon-sm" : "sm"}
        variant={compact ? "ghost" : "outline"}
        className={className}
        title={compact ? feedback || name : undefined}
        aria-label={compact ? name : undefined}
        aria-busy={pending}
        aria-disabled={pending}
        onClick={copy}
      >
        <span aria-hidden className="grid [&>svg]:col-start-1 [&>svg]:row-start-1 [&>svg]:transition-[opacity,filter]">
          <Check className={status === "copied" ? "" : "opacity-0 blur-[2px]"} />
          <Copy className={status === "idle" ? "" : "opacity-0 blur-[2px]"} />
          {pending && <Spinner />}
          {status === "failed" && <CircleAlert className="text-destructive" />}
        </span>
        {compact ? null : pending ? name : feedback || name}
      </Button>
      <span role="status" className="sr-only">{feedback}</span>
    </>
  );
}

/** One link just made, as `LinkTable` lists it. */
export interface MintedLink {
  id: number;
  label?: string | null;
  link: string;
  /** A teacher's invitation, marked beside the name. */
  teacher?: boolean;
  /** Whether it went by mail, where mail was asked for. */
  sent?: boolean;
}

/**
 * THE LINKS A BATCH JUST MADE, one table for the administrator's batch and the teacher's
 * (user's request, 2026-10-07: the same thing was a well of rows in «Clase» and a framed box in
 * «Administración»): the name, the link, whether it was mailed, and its copy button.
 */
export function LinkTable({ label, rows }: { label: string; rows: MintedLink[] }) {
  const { t } = useT();
  const mailed = rows.some((row) => row.sent !== undefined);
  return (
    <Table aria-label={label} minWidth="0" className="table-fixed">
      <THead>
        <tr>
          <TH className="w-48">{t("class.col.invitee")}</TH>
          <TH>{t("class.col.link")}</TH>
          {mailed ? <TH className="w-28">{t("class.col.mail")}</TH> : null}
          <TH className="w-12">
            <span className="sr-only">{t("acc.copy")}</span>
          </TH>
        </tr>
      </THead>
      <TBody>
        {rows.map((row) => (
          <TR key={row.id} className="h-11">
            <TD>
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate text-body font-medium" title={row.label ?? undefined}>
                  {row.label || "—"}
                </span>
                {row.teacher ? (
                  <Badge variant="outline" className="shrink-0">
                    {t("class.invites.teacherBadge")}
                  </Badge>
                ) : null}
              </span>
            </TD>
            <TD className="truncate font-mono text-muted-foreground" title={row.link}>
              {row.link}
            </TD>
            {mailed ? (
              <TD className={row.sent === false ? "text-destructive" : "text-muted-foreground"}>
                {row.sent === undefined ? "—" : t(row.sent ? "class.invites.sent" : "class.invites.notSent")}
              </TD>
            ) : null}
            <TD className="py-1.5 text-right">
              <CopyButton text={row.link} compact />
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
