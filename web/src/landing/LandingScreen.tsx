import "./i18n";
import "./landing.css";

import { ArrowRight, ArrowUpRight, Monitor, Moon, Sun } from "lucide-react";
import { useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Lockup } from "@/components/ui/logo";
import { DEMO_PATH, LOGIN_PATH } from "@/features/auth/AuthGate";
import { useT } from "@/lib/i18n";
import { Link } from "@/lib/router";
import { themeStore } from "@/state/theme";

import { START_AT_GENERATE } from "./DemoPage";
import { LanguageSwitch } from "./LanguageSwitch";
import { useSectionNav } from "./sectionNav";
import { StudyExample } from "./StudyExample";

const SECTIONS = ["how", "demo"] as const;

export function LandingScreen() {
  const { active, go } = useSectionNav([...SECTIONS]);
  const { t } = useT();
  const demo = useRef<HTMLElement>(null);
  const join = useRef<HTMLElement>(null);
  const above = useHeights([demo, join]);
  return (
    <div className="landing">
      <header className="landing-header">
        <a href="#top" onClick={(event) => go(event, null)} aria-label={t("landing.home")}><Lockup /></a>
        <nav aria-label={t("landing.nav.label")}>
          {SECTIONS.map((id) => (
            <a key={id} href={`#${id}`} aria-current={active === id ? "location" : undefined}
              onClick={(event) => go(event, id)}>{t(`landing.nav.${id}`)}</a>
          ))}
        </nav>
        <ThemeSwitch />
        <LanguageSwitch />
        <Link to={LOGIN_PATH} className="landing-login">
          {t("landing.login")}<ArrowUpRight aria-hidden />
        </Link>
      </header>
      <main>
        <section id="top" className="landing-intro" aria-labelledby="top-title">
          <h1 id="top-title">{t("landing.hero.title")} <em>{t("landing.hero.emphasis")}</em></h1>
          <p>
            {t("landing.hero.lead")} <strong>{t("landing.hero.material")}</strong>{t("landing.hero.tail")}
          </p>
          <Link to={DEMO_PATH} className={buttonVariants({ variant: "attention", size: "xl" })}>
            {t("landing.hero.demo")}<ArrowRight aria-hidden />
          </Link>
          <a className="landing-shortcut" href="#how" onClick={(event) => go(event, "how")}>
            {t("landing.nav.how")}
          </a>
        </section>
        <Explanation />
        <StudyExample />
        <section id="demo" aria-labelledby="demo-title" ref={demo} className="landing-demo">
          <div className="landing-grid" id="demo-head">
            <h2 id="demo-title">{t("landing.demo.title")}</h2>
            <div>
              <p>{t("landing.demo.lead")}</p>
              <div className="landing-links">
                <Link to={DEMO_PATH} className={buttonVariants({ size: "lg" })}>
                  {t("landing.demo.open")}<ArrowRight aria-hidden />
                </Link>
                <Link to={`${DEMO_PATH}?${START_AT_GENERATE}`}>{t("landing.demo.openGenerate")}</Link>
              </div>
            </div>
          </div>
        </section>
        <section ref={join} className="landing-join" aria-labelledby="join-title">
          <div>
            <h2 id="join-title">{t("landing.join.title")}</h2>
            <p>{t("landing.join.body")}</p>
          </div>
          <div>
            <p>{t("landing.join.account")}</p>
            <Link to={LOGIN_PATH}>{t("landing.login")}<ArrowUpRight aria-hidden /></Link>
          </div>
        </section>
      </main>
      <footer style={{ minHeight: `calc(100dvh - 5.5rem - ${above}px)` }}>
        <Lockup />
        <p>{t("landing.footer.licence")}</p>
      </footer>
    </div>
  );
}

function Explanation() {
  const { t } = useT();
  return (
    <section id="how" aria-labelledby="how-title">
      <div className="landing-grid" id="how-head">
        <h2 id="how-title">{t("landing.how.title")}</h2>
        <div>
          <p>{t("landing.how.lead")}</p>
          <p>{t("landing.how.review")}</p>
        </div>
      </div>
      <div className="landing-uses">
        {([1, 2, 3] as const).map((n) => (
          <section key={n}>
            <span aria-hidden>{String(n).padStart(2, "0")}</span>
            <h3>{t(`landing.how.step${n}Title`)}</h3>
            <p>{t(`landing.how.step${n}Body`)}</p>
            <blockquote>{t(`landing.how.step${n}Quote`)}</blockquote>
          </section>
        ))}
      </div>
    </section>
  );
}

function ThemeSwitch() {
  const { t } = useT();
  const theme = useSyncExternalStore(themeStore.subscribe, themeStore.getSnapshot, themeStore.getSnapshot);
  return (
    <label className="landing-theme">
      <span aria-hidden>
        <Monitor data-active={theme === "system"} />
        <Sun data-active={theme === "light"} />
        <Moon data-active={theme === "dark"} />
      </span>
      <select aria-label={t("theme.label")} value={theme} title={t(`theme.${theme}`)}
        onChange={(event) => {
          const value = event.target.value;
          if (value === "system" || value === "light" || value === "dark") themeStore.set(value);
        }}>
        {(["system", "light", "dark"] as const).map((id) =>
          <option value={id} key={id}>{t(`theme.${id}`)}</option>
        )}
      </select>
    </label>
  );
}

/** The summed height of some elements, read again whenever one of them changes size. */
function useHeights(refs: RefObject<HTMLElement | null>[]): number {
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const elements = refs.map((ref) => ref.current).filter((element) => element !== null);
    if (!elements.length || typeof ResizeObserver === "undefined") return;
    const measure = () => setHeight(elements.reduce((sum, element) => sum + element.offsetHeight, 0));
    const observer = new ResizeObserver(measure);
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
    // The refs are the page's own and never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return height;
}
