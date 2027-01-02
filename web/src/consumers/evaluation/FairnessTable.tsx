import { ChevronRight } from "lucide-react";
import { useState } from "react";

import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { useT, type Key } from "@/lib/i18n";

/**
 * The contract of fairness, on screen rather than only in the plan.
 *
 * An experiment whose author designed the three conditions and has a stake in the result
 * needs its safeguards visible to whoever is judging — and to whoever reads the memoria.
 * This is the same table the code implements, kept where the evaluator can open it. A
 * session pits the system against ONE of the other two columns, drawn by its seed; the
 * table still lists all three, because what each arm receives does not depend on which
 * session it lands in.
 */
const ROWS: { fieldKey: Key; naive: boolean | Key; rag: boolean | Key; system: boolean | Key }[] = [
  { fieldKey: "fair.row.concepts", naive: true, rag: true, system: true },
  { fieldKey: "fair.row.descriptions", naive: false, rag: false, system: true },
  { fieldKey: "fair.row.instructions", naive: true, rag: true, system: true },
  // The rag arm's prompt IS the naive one plus its sections, so the pinned fields reach it
  // spoken in prose exactly as they reach the commercial model; only the system pins them.
  { fieldKey: "fair.row.decisions", naive: "fair.v.asText", rag: "fair.v.asText", system: true },
  // All three get `content_context.prompt_block()` WHOLE: `naive.build_prompt` speaks the
  // three facts by name and pastes the prose under them, and the rag prompt is built on it.
  // With the facts alone the two baselines invent the rest, the programming language
  // included.
  {
    fieldKey: "fair.row.context",
    naive: "fair.v.fullProse",
    rag: "fair.v.fullProse",
    system: "fair.v.fullProse",
  },
  {
    fieldKey: "fair.row.outputKeys",
    naive: "fair.v.oneLine",
    rag: "fair.v.schema",
    system: "fair.v.schemaGuide",
  },
  { fieldKey: "fair.row.noGreetings", naive: true, rag: true, system: true },
  // The profile's prose is the SYSTEM's alone: `rag_generation_prompt` carries neither the
  // rules block, the field descriptions, the difficulty criterion nor the modality's own
  // description. Without these two rows the table would claim the `naive → rag` step
  // measures "bank + profile".
  { fieldKey: "fair.row.modality", naive: false, rag: false, system: true },
  { fieldKey: "fair.row.rules", naive: false, rag: false, system: true },
  // What the rag arm retrieves over is the RAW DOCUMENTS and not the bank: the slots read
  // with a plain extractor, cut, embedded flat and searched by cosine. The bank is the
  // system's few-shot and nobody else's.
  { fieldKey: "fair.row.rawDocs", naive: false, rag: "fair.v.flatCosine", system: false },
  { fieldKey: "fair.row.examples", naive: false, rag: false, system: "fair.v.byLabel" },
  { fieldKey: "fair.row.prerequisites", naive: false, rag: false, system: true },
  { fieldKey: "fair.row.curriculum", naive: false, rag: false, system: true },
  // The guardrail and the admissibility judge screen the commission ONCE for the session,
  // but only `system` is handed the ruling: `run._screen` stores it and `arms/system`
  // forwards it, so the other two get the free text untyped. The typing is a capability of
  // the system under test, not a condition the three share.
  { fieldKey: "fair.row.admissibility", naive: false, rag: false, system: true },
  {
    fieldKey: "fair.row.reasoning",
    naive: "fair.v.providers",
    rag: "fair.v.drawn",
    system: "fair.v.drawn",
  },
];

function Cell({ value }: { value: boolean | Key }) {
  const { t } = useT();
  if (value === true) return <span className="text-settled">{t("fair.yes")}</span>;
  if (value === false) return <span className="text-muted-foreground">{t("fair.no")}</span>;
  return <span className="text-muted-foreground">{t(value)}</span>;
}

export function FairnessTable({ className }: { className?: string }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);

  return (
    // A fold of the block it sits in, with no frame of its own: the table under it lies flat on
    // that block as every table does (2026-10-07).
    <div className={cn("space-y-2", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex min-h-11 items-center gap-2 py-1 text-left text-small font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronRight className={cn("size-3.5 transition-transform", open && "rotate-90")} />
        {t("fair.title")}
      </button>
      {open ? (
        <div>
          {/* The three arms stay in the declared order — naive, rag, system — which is what
              their contrast pairs were validated on. */}
          <Table minWidth="34rem">
            <THead>
              <TR>
                <TH>{t("fair.col.commission")}</TH>
                <TH>{t("fair.col.naive")}</TH>
                <TH>{t("fair.col.rag")}</TH>
                <TH>{t("fair.col.system")}</TH>
              </TR>
            </THead>
            <TBody>
              {ROWS.map((row) => (
                <TR key={row.fieldKey}>
                  <TD>{t(row.fieldKey)}</TD>
                  <TD>
                    <Cell value={row.naive} />
                  </TD>
                  <TD>
                    <Cell value={row.rag} />
                  </TD>
                  <TD>
                    <Cell value={row.system} />
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <p className="px-3 py-2 text-small leading-relaxed text-muted-foreground">
            {t("fair.footnote")}
          </p>
        </div>
      ) : null}
    </div>
  );
}
