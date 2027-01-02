import { ArrowLeft, FileText, Minus, Plus, Shuffle } from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";

import { TabStrip, tabIds } from "@/components/TabStrip";
import { useRadioGroup } from "@/components/ui/radio";
import { useT } from "@/lib/i18n";

import { exercise, SUBJECTS, SYMBOLS, TOPICS, VARIANTS, type Subject, type Topic, type Variant } from "./examples";

const STRIP = "landing-example";

export function StudyExample() {
  const { t } = useT();
  const [subject, setSubject] = useState<Subject>("programming");
  return (
    <section className="study" aria-labelledby="study-title">
      <div className="study-tabs">
        <h2 id="study-title">{t("landing.example.label")}</h2>
        <TabStrip
          id={STRIP}
          label={t("landing.example.subjects")}
          items={SUBJECTS.map((value) => ({ value, label: t(`landing.example.${value}.subject`) }))}
          value={subject}
          onChange={setSubject}
        />
      </div>
      <div className="grid">
        {SUBJECTS.map((id) => {
          const ids = tabIds(STRIP, id);
          const active = id === subject;
          return (
            <div
              key={id}
              role="tabpanel"
              id={ids.panel}
              aria-labelledby={ids.tab}
              className={active ? "study-panel visible opacity-100" : "study-panel invisible opacity-0"}
              inert={!active}
            >
              <Example subject={id} />
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Example({ subject }: { subject: Subject }) {
  const { t } = useT();
  const [topic, setTopic] = useState<Topic>(0);
  const [open, setOpen] = useState(false);
  const [variant, setVariant] = useState<Variant>(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const prompt = useRef<HTMLDivElement>(null);
  const move = (next: Variant) => {
    setChoice(null);
    setRevealed(false);
    setVariant(next);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      prompt.current?.animate([{ clipPath: "inset(0 0 75%)", opacity: 0.6 }, { clipPath: "inset(0)", opacity: 1 }], 180);
    }
  };
  const drag = useSwipe(variant, move);
  const { question, body, chain, values, solution } = exercise(t, subject, topic, open, variant);
  const feedback = choice === null ? "" : choice === 0
    ? t("landing.example.correct")
    : t("landing.example.incorrect", { value: values[choice] });
  const answerId = `study-answer-${subject}`;
  return (
    <>
      <div className="study-sources">
        <Source
          title={t("landing.example.notes", { subject: t(`landing.example.${subject}.subject`) })}
          options={TOPICS}
          value={topic}
          change={(next) => { setTopic(next); move(variant); }}
          symbols={SYMBOLS[subject]}
          label={(index) => t(`landing.example.${subject}.topic${index}`)}
        />
        <Source
          title={t("landing.example.exam")}
          options={[false, true]}
          value={open}
          change={(next) => { setOpen(next); move(variant); }}
          label={(written) => t(written ? `landing.example.${subject}.format` : "landing.example.multiple")}
        />
      </div>
      <Junction />
      <article className="study-result">
        <div className="study-actions">
          <span>
            <span className="study-count-label">{t("landing.example.exercise", { n: variant + 1 })}</span>
            <span aria-hidden className="study-count-short">{variant + 1} / {VARIANTS.length}</span>
          </span>
          <button type="button" aria-label={t("landing.example.previous")} aria-disabled={!variant}
            onClick={() => { if (variant > 0) move(VARIANTS[variant - 1]); }}>
            <ArrowLeft aria-hidden />
          </button>
          <button type="button" onClick={() => move(VARIANTS[(variant + 1) % VARIANTS.length])}>
            <Shuffle aria-hidden />{t("landing.example.again")}
          </button>
        </div>
        <div className="study-prompt" ref={prompt} aria-live="polite" aria-atomic="true" {...drag}>
          <h3>{question}</h3>
          {subject === "programming" ? (
            <pre><code>{body.split(/\b(if|else|for|in|range|print)\b/g).map((text, i) =>
              i % 2 ? <strong key={i}>{text}</strong> : text
            )}</code></pre>
          ) : (
            <div className="study-context">
              {subject === "language" ? <q>{body}</q> : body}
              {subject === "physics" ? <Cyclist variant={variant} /> : null}
              {chain ? <div className="study-chain">{chain.map((word) => <span key={word}>{word}</span>)}</div> : null}
            </div>
          )}
        </div>
        {!open && (
          <div className="study-choices" role="group" aria-label={question}>
            {TOPICS.map((i) => {
              const index = (i + variant + topic + 2) % 3;
              return (
                <button key={i} type="button" aria-pressed={choice === index}
                  onClick={() => { setChoice(index); setRevealed(true); }}>
                  {values[index]}
                </button>
              );
            })}
          </div>
        )}
        <button className="study-solve" type="button" aria-expanded={revealed}
          aria-controls={answerId} onClick={() => setRevealed(!revealed)}>
          {t("landing.example.solution")}
          <span className="study-icon" aria-hidden><Plus /><Minus /></span>
        </button>
        <div className="study-answer" id={answerId} inert={!revealed} aria-live="polite">
          <div><p>{revealed ? feedback + " " + solution : null}</p></div>
        </div>
      </article>
    </>
  );
}

function Source<T extends Topic | boolean>({ title, options, value, change, symbols, label }: {
  title: string;
  options: readonly T[];
  value: T;
  change: (next: T) => void;
  symbols?: readonly string[];
  label: (option: T) => string;
}) {
  const radios = useRadioGroup(options, value, change);
  return (
    <div className="study-source" role="radiogroup" aria-label={title} {...radios.group}>
      <h3><FileText aria-hidden />{title}<small aria-hidden>PDF</small></h3>
      {options.map((option, i) => (
        <button key={i} type="button" role="radio" aria-checked={option === value}
          {...radios.radio(option)} onClick={() => { if (option !== value) change(option); }}>
          {symbols && <code aria-hidden>{symbols[i]}</code>}
          {label(option)}
        </button>
      ))}
    </div>
  );
}

function Junction() {
  return (
    <div className="study-junction" aria-hidden>
      <svg viewBox="0 0 200 400" preserveAspectRatio="none">
        <path d="M0 114H24C91 114 44 200 106 200H200M0 325H24C91 325 44 200 106 200" />
      </svg>
      <span>
        <svg viewBox="0 0 44 10">
          <rect width="10" height="10" /><rect x="17" width="10" height="10" />
          <rect x="35" y="1" width="8" height="8" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      </span>
    </div>
  );
}

function Cyclist({ variant }: { variant: Variant }) {
  return (
    <svg className="study-ride" viewBox="0 0 320 60" aria-hidden>
      <path d="M6 48H314M6 40V55M314 40V55M284 20h28l-6-6m6 6-6 6" />
      <g transform={`translate(${42 + variant * 32} 0)`}>
        <circle cx="0" cy="36" r="11" /><circle cx="40" cy="36" r="11" />
        <path d="M0 36 11 19H33L20 36H0M20 36 9 14M3 14h12M40 36 30 9h9" />
      </g>
    </svg>
  );
}

/** Only the prompt moves. A vertical gesture stays with the page. */
function useSwipe(variant: Variant, move: (next: Variant) => void) {
  const origin = useRef<number | null>(null);
  const end = (event: PointerEvent<HTMLDivElement>, commit: boolean) => {
    if (origin.current === null || !event.isPrimary) return;
    const dx = event.clientX - origin.current;
    origin.current = null;
    event.currentTarget.style.removeProperty("transform");
    const next = VARIANTS[variant - Math.sign(dx)];
    if (commit && Math.abs(dx) >= 48 && next !== undefined) move(next);
  };
  return {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (!event.isPrimary || event.pointerType === "mouse") return;
      origin.current = event.clientX;
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      if (!event.isPrimary || origin.current === null || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const dx = event.clientX - origin.current;
      const edge = VARIANTS[variant - Math.sign(dx)] === undefined;
      event.currentTarget.style.transform = `translateX(${(edge ? 10 : 24) * Math.tanh(dx / 60)}px)`;
    },
    onPointerUp: (event: PointerEvent<HTMLDivElement>) => end(event, true),
    onPointerCancel: (event: PointerEvent<HTMLDivElement>) => end(event, false),
    onLostPointerCapture: (event: PointerEvent<HTMLDivElement>) => end(event, false),
  };
}
