import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  ChevronDownIcon,
  AccessibilityIcon,
  ArrowRightIcon,
  CpuIcon,
  FileDownIcon,
  FileSearchIcon,
  GaugeIcon,
  LayersIcon,
  LightbulbIcon,
  LoaderCircleIcon,
  MonitorIcon,
  RocketIcon,
  UsersIcon,
  SearchIcon,
  SwordsIcon,
  XIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePageContext } from "vike-react/usePageContext";
import { ConversionCtaButton } from "@/components/ConversionCtaButton";
import { LighthouseScoreRing } from "@/components/LighthouseScoreRing";
import { trackEvent } from "@/src/analytics";
import { DEFAULT_LANG, type SupportedLang } from "@/src/i18n-config";
import { localizePath } from "@/src/localizedRoutes";
import { prefersReducedMotion } from "@/src/prefersReducedMotion";
import { quoteFormHref } from "@/src/quoteForm";
import {
  compareSiteChecks,
  explainSiteCheck,
  SUMMARY_WAIT_MS,
  runSiteCheck,
  runSiteCheckWithRetry,
  SiteCheckFailure,
  type SiteCheckComparison as SiteCheckComparisonData,
  type SiteCheckError,
  type SiteCheckResult,
  type SiteCheckStrategy,
  type SiteCheckSummary as SiteCheckSummaryData,
} from "@/src/services/siteCheckService";
import { scrollToSiteCheckItem, siteCheckAnchorId } from "@/src/siteCheckAnchors";
import { SiteCheckSummary } from "@/components/SiteCheckSummary";
import { SiteCheckComparison, SiteCheckScoreboard } from "@/components/SiteCheckComparison";
import { SiteCheckProgress, type SiteCheckPhase } from "@/components/SiteCheckProgress";
import { SiteCheckViewPicker, type SiteCheckView } from "@/components/SiteCheckViewPicker";
import type { AppLang } from "@/src/services/serviceCardsService";
import { storeSiteCheck } from "@/src/siteCheckStorage";
import { JsonLd } from "@/components/JsonLd";
import {
  SectionIcon,
  SiteCheckAudit,
  SiteCheckPlatform,
  SiteCheckScreens,
} from "@/components/SiteCheckAudit";
import { SITE_URL } from "@/components/site";
import { getSeoEntry } from "@/src/seo";
import { buildFaqJsonLd, buildWebApplicationJsonLd } from "@/src/structuredData";

const SCORE_KEYS = ["performance", "accessibility", "bestPractices", "seo"] as const;
const ABOUT_ICONS: Record<(typeof SCORE_KEYS)[number], LucideIcon> = {
  performance: ZapIcon,
  accessibility: AccessibilityIcon,
  bestPractices: ShieldCheckIcon,
  seo: SearchIcon,
};
// What the check adds beyond the four Lighthouse scores.
const EXTRA_ABOUT: Array<{ key: "seoBasics" | "tech" | "platform"; Icon: LucideIcon }> = [
  { key: "seoBasics", Icon: FileSearchIcon },
  { key: "tech", Icon: CpuIcon },
  { key: "platform", Icon: LayersIcon },
];
const PROGRESS_STEP_MS = 7000;

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms));
}

function hostOf(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function formatSeconds(ms: number, lang: AppLang) {
  return (ms / 1000).toLocaleString(lang === "en" ? "en-US" : lang === "de" ? "de-DE" : "hu-HU", {
    maximumFractionDigits: 1,
  });
}

// Real-user values in the unit people know: seconds for LCP, ms for INP,
// and CLS from its x100 integer.
function formatField(id: "lcp" | "inp" | "cls", percentile: number, lang: AppLang) {
  if (id === "lcp") return `${formatSeconds(percentile, lang)} s`;
  if (id === "inp") return `${percentile} ms`;
  return (percentile / 100).toLocaleString(lang === "en" ? "en-US" : "hu-HU", {
    maximumFractionDigits: 2,
  });
}

// The verdict under the result's title, coloured like the performance score.
const VERDICT_CLASS = {
  good: "border-emerald-300/30 bg-emerald-400/10 text-emerald-100",
  average: "border-amber-300/30 bg-amber-400/10 text-amber-100",
  poor: "border-rose-300/35 bg-rose-500/10 text-rose-100",
} as const;
const VERDICT_DOT = {
  good: "bg-emerald-300",
  average: "bg-amber-300",
  poor: "bg-rose-300",
} as const;

function labTone(score: number | null) {
  if (score === null) return { text: "text-white", dot: "bg-white/40" };
  if (score >= 0.9) return { text: "text-emerald-300", dot: "bg-emerald-300" };
  if (score >= 0.5) return { text: "text-amber-300", dot: "bg-amber-300" };
  return { text: "text-rose-300", dot: "bg-rose-300" };
}

const CATEGORY_CLASS: Record<string, string> = {
  FAST: "text-emerald-300 border-emerald-300/40 bg-emerald-400/10",
  AVERAGE: "text-amber-300 border-amber-300/40 bg-amber-400/10",
  SLOW: "text-rose-300 border-rose-300/40 bg-rose-400/10",
};

export default function Page() {
  const { t } = useTranslation();
  const pageContext = usePageContext() as { lang?: SupportedLang };
  const lang = (pageContext.lang ?? DEFAULT_LANG) as AppLang;
  const inputId = useId();

  const [url, setUrl] = useState("");
  const [strategy, setStrategy] = useState<SiteCheckStrategy>("mobile");
  const [isChecking, setIsChecking] = useState(false);
  const [progressIndex, setProgressIndex] = useState(0);
  const [error, setError] = useState<SiteCheckError | null>(null);
  // The visitor's own site (the only one, unless compared with a competitor).
  const [ownResult, setOwnResult] = useState<SiteCheckResult | null>(null);
  // Comparing: the form's second address, the competitor's result, the AI
  // comparison and which of the two technical reports is shown.
  const [comparing, setComparing] = useState(false);
  const [rivalUrl, setRivalUrl] = useState("");
  const [rival, setRival] = useState<SiteCheckResult | null>(null);
  const [comparison, setComparison] = useState<SiteCheckComparisonData | null>(null);
  const [side, setSide] = useState<"own" | "rival">("own");
  // Which of the two sites a failed comparison failed on.
  const [errorSite, setErrorSite] = useState<"own" | "rival" | null>(null);
  const result = side === "rival" && rival ? rival : ownResult;
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [isMakingPdf, setIsMakingPdf] = useState(false);
  const [pdfFailed, setPdfFailed] = useState(false);
  const [summary, setSummary] = useState<SiteCheckSummaryData | null>(null);
  const [isSummarising, setIsSummarising] = useState(false);
  // The summary was asked for and none came: the card says so.
  const [summaryFailed, setSummaryFailed] = useState(false);
  // Which part of the result is open: none until the visitor picks one.
  const [view, setView] = useState<SiteCheckView | null>(null);
  // A measured item an AI action asked to show, once the report is open.
  const [pendingItem, setPendingItem] = useState<string | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<HTMLDivElement | null>(null);
  const summaryRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<SiteCheckPhase>("measuring");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const resultRef = useRef<HTMLDivElement | null>(null);
  // Only the latest check's summary may land (an older one can finish later).
  const summaryRequest = useRef(0);
  // A new result waits to be brought into view until the check is over.
  const revealResult = useRef(false);

  const guideRaw = t("siteCheck.guide.paragraphs", { returnObjects: true }) as unknown;
  const guideParagraphs = Array.isArray(guideRaw)
    ? guideRaw.filter((p): p is string => typeof p === "string")
    : [];
  const faqRaw = t("siteCheck.faq.items", { returnObjects: true }) as unknown;
  const faq = Array.isArray(faqRaw)
    ? (faqRaw as Array<{ q?: unknown; a?: unknown }>).filter(
        (item): item is { q: string; a: string } =>
          typeof item.q === "string" && typeof item.a === "string"
      )
    : [];
  const didYouKnowRaw = t("siteCheck.didYouKnow.items", { returnObjects: true }) as unknown;
  const didYouKnow = Array.isArray(didYouKnowRaw) ? (didYouKnowRaw as string[]) : [];
  const progress = t("siteCheck.progress", { returnObjects: true }) as unknown;
  const progressSteps = Array.isArray(progress) ? (progress as string[]) : [];

  // Moves the progress text along while the check runs (it has no real
  // progress to report), stopping at the last step.
  useEffect(() => {
    if (!isChecking) return;
    setProgressIndex(0);
    const timer = window.setInterval(() => {
      setProgressIndex((index) => Math.min(index + 1, Math.max(progressSteps.length - 1, 0)));
    }, PROGRESS_STEP_MS);
    return () => window.clearInterval(timer);
  }, [isChecking, progressSteps.length]);

  // The progress card takes the form's place: keep it on screen.
  useEffect(() => {
    if (!isChecking) return;
    progressRef.current?.scrollIntoView({
      block: "center",
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }, [isChecking]);

  // An AI action's "show the measured result": open the report, then go there.
  useEffect(() => {
    if (view !== "tech" || !pendingItem) return;
    scrollToSiteCheckItem(pendingItem, !prefersReducedMotion());
    setPendingItem(null);
  }, [view, pendingItem]);

  const openView = (next: SiteCheckView) => {
    setView(next);
    trackEvent("site_check_view", { view: next });
    // The AI summary is a chat: bring Syna's window up to fill the screen.
    window.requestAnimationFrame(() =>
      (next === "ai" ? summaryRef : viewRef).current?.scrollIntoView({
        block: "start",
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      })
    );
  };

  // Seconds since the check started, shown on the progress card.
  useEffect(() => {
    if (!isChecking) return;
    const started = Date.now();
    setElapsedSeconds(0);
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isChecking]);

  // When the check is over, go to the three ways to view the result. Only
  // then: until isChecking turns false the progress card is still up and the
  // form is hidden, and the page moves when they swap (Safari keeps no scroll
  // anchor), which used to leave the quote box on screen instead.
  useEffect(() => {
    if (!result || isChecking || !revealResult.current) return;
    revealResult.current = false;
    const frame = window.requestAnimationFrame(() => {
      viewRef.current?.scrollIntoView({
        block: "center",
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
      resultRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [result, isChecking]);

  // The measured results and their AI summary appear together: the progress
  // card stays up while the summary is written. A summary slower than
  // SUMMARY_WAIT_MS lands on the results later; none at all shows nothing.
  const showWithSummary = async (checked: SiteCheckResult) => {
    const request = ++summaryRequest.current;
    setPhase("summarising");
    const pending = explainSiteCheck(checked.url, checked.strategy, lang);
    const early = await Promise.race([
      pending.then((value) => ({ value })),
      wait(SUMMARY_WAIT_MS).then(() => null),
    ]);
    if (request !== summaryRequest.current) return;
    setView(null);
    revealResult.current = true;
    setRival(null);
    setComparison(null);
    setSide("own");
    setOwnResult(checked);
    setCheckedAt(new Date());
    if (early) {
      setSummary(early.value);
      setSummaryFailed(early.value === null);
      setIsSummarising(false);
      return;
    }
    setSummary(null);
    setSummaryFailed(false);
    setIsSummarising(true);
    // The check itself is over: the summary lands on the results when it
    // comes, without keeping the progress card up until then.
    void pending.then((late) => {
      if (request !== summaryRequest.current) return;
      setSummary(late);
      setSummaryFailed(late === null);
      setIsSummarising(false);
    });
  };

  const check = async (
    target: string,
    device: SiteCheckStrategy,
    trigger: "form" | "other_device" = "form"
  ) => {
    if (!target.trim() || isChecking) return;
    trackEvent("site_check_start", { strategy: device, trigger, mode: "single" });
    setIsChecking(true);
    setPhase("measuring");
    setError(null);
    setErrorSite(null);
    setStrategy(device);
    try {
      const next = await runSiteCheck(target.trim(), device, lang);
      // Kept for the quote form, which offers to attach it.
      storeSiteCheck(next);
      trackEvent("site_check_run", { strategy: device, result: "success", mode: "single" });
      await showWithSummary(next);
    } catch (failure) {
      const reason = failure instanceof SiteCheckFailure ? failure.reason : "busy";
      setError(reason);
      trackEvent("site_check_run", { strategy: device, result: "error", reason, mode: "single" });
    } finally {
      setIsChecking(false);
    }
  };

  // The measured results of both sites and their AI comparison appear
  // together, like a single check with its summary.
  const showComparison = async (own: SiteCheckResult, other: SiteCheckResult) => {
    const request = ++summaryRequest.current;
    setPhase("summarising");
    const pending = compareSiteChecks(own.url, other.url, own.strategy, lang);
    const early = await Promise.race([
      pending.then((value) => ({ value })),
      wait(SUMMARY_WAIT_MS).then(() => null),
    ]);
    if (request !== summaryRequest.current) return;
    setView(null);
    revealResult.current = true;
    setSide("own");
    setOwnResult(own);
    setRival(other);
    setSummary(null);
    setCheckedAt(new Date());
    if (early) {
      setComparison(early.value);
      setSummaryFailed(!early.value?.summary);
      setIsSummarising(false);
      return;
    }
    setComparison(null);
    setSummaryFailed(false);
    setIsSummarising(true);
    void pending.then((late) => {
      if (request !== summaryRequest.current) return;
      setComparison(late);
      setSummaryFailed(!late?.summary);
      setIsSummarising(false);
    });
  };

  // Both sites are checked at once, on the same device.
  const compareSites = async (
    own: string,
    other: string,
    device: SiteCheckStrategy,
    trigger: "form" | "other_device" = "form"
  ) => {
    if (!own.trim() || !other.trim() || isChecking) return;
    trackEvent("site_check_start", { strategy: device, trigger, mode: "compare" });
    setIsChecking(true);
    setPhase("measuring");
    setError(null);
    setErrorSite(null);
    setStrategy(device);
    const tagged = (site: "own" | "rival", target: string) =>
      runSiteCheckWithRetry(target.trim(), device, lang).catch((failure: unknown) => {
        throw { site, failure };
      });
    try {
      const [mine, theirs] = await Promise.all([tagged("own", own), tagged("rival", other)]);
      storeSiteCheck(mine);
      trackEvent("site_check_run", { strategy: device, result: "success", mode: "compare" });
      await showComparison(mine, theirs);
    } catch (caught) {
      const { site, failure } = caught as { site?: "own" | "rival"; failure?: unknown };
      const reason = failure instanceof SiteCheckFailure ? failure.reason : "busy";
      setError(reason);
      setErrorSite(site ?? null);
      trackEvent("site_check_run", { strategy: device, result: "error", reason, mode: "compare" });
    } finally {
      setIsChecking(false);
    }
  };

  const downloadPdf = async () => {
    if (!result || isMakingPdf) return;
    setIsMakingPdf(true);
    setPdfFailed(false);
    try {
      const { downloadSiteCheckReport } = await import("@/src/siteCheckReport");
      await downloadSiteCheckReport(
        result,
        t,
        lang,
        checkedAt ?? new Date(),
        rival ? null : summary,
        rival && ownResult ? { own: ownResult, competitor: rival, comparison } : null
      );
      trackEvent("site_check_pdf", { strategy: result.strategy });
    } catch {
      setPdfFailed(true);
    } finally {
      setIsMakingPdf(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Close the phone's keyboard now: closing later resizes the view while
    // the result is being scrolled to.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (comparing) void compareSites(url, rivalUrl, strategy);
    else void check(url, strategy);
  };

  const otherDevice: SiteCheckStrategy = result?.strategy === "mobile" ? "desktop" : "mobile";
  const performance = result?.scores.performance ?? null;
  const verdict =
    performance === null
      ? null
      : performance >= 90
        ? "good"
        : performance >= 50
          ? "average"
          : "poor";

  const seo = getSeoEntry("/site-check", lang);

  return (
    <>
      <JsonLd
        data={buildWebApplicationJsonLd({
          url: new URL(localizePath("/site-check", lang), SITE_URL).toString(),
          name: t("siteCheck.label"),
          description: seo.description,
          lang,
        })}
      />
      <section className="mx-auto w-full max-w-4xl px-6 pt-36 pb-10 text-center sm:pt-40 sm:pb-14">
        {/* The question is the visual headline; the keyword line above it is
            the page's <h1> (as on the other main pages). */}
        <hgroup>
          <h1 className="fancy-eyebrow text-xs font-semibold tracking-[0.2em] text-(--accent) uppercase">
            {t("siteCheck.h1")}
          </h1>
          <p className="mx-auto mt-4 max-w-3xl text-4xl font-semibold tracking-tight text-balance text-white sm:text-5xl">
            {t("siteCheck.title")}
          </p>
        </hgroup>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-pretty text-white/78 sm:text-lg">
          {t("siteCheck.intro")}
        </p>

        {/* While the check runs, the progress card takes the form's place. */}
        {!isChecking ? (
          <form
            onSubmit={handleSubmit}
            className="fancy-card mx-auto mt-8 max-w-2xl rounded-3xl p-4 text-left sm:p-5"
            aria-busy={isChecking}
          >
            <div
              className={`flex flex-col gap-3 ${comparing ? "sm:flex-row sm:items-end" : "sm:flex-row"}`}
            >
              <div className={`grid min-w-0 flex-1 gap-3 ${comparing ? "sm:grid-cols-2" : ""}`}>
                <div className="min-w-0">
                  <label
                    htmlFor={inputId}
                    className={
                      comparing ? "mb-1.5 block text-xs font-semibold text-white/70" : "sr-only"
                    }
                  >
                    {comparing ? t("siteCheck.compare.ownLabel") : t("siteCheck.urlLabel")}
                  </label>
                  <input
                    id={inputId}
                    type="text"
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={500}
                    required
                    value={url}
                    onChange={(event) => setUrl(event.target.value)}
                    placeholder={t("siteCheck.urlPlaceholder")}
                    className="w-full min-w-0 rounded-xl border border-white/15 bg-black/25 px-4 py-3 text-base text-white placeholder:text-white/40 focus:border-(--accent) focus:outline-none"
                  />
                </div>
                {comparing ? (
                  <div className="min-w-0">
                    <label
                      htmlFor={`${inputId}-rival`}
                      className="mb-1.5 block text-xs font-semibold text-white/70"
                    >
                      {t("siteCheck.compare.rivalLabel")}
                    </label>
                    <input
                      id={`${inputId}-rival`}
                      type="text"
                      inputMode="url"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      maxLength={500}
                      required
                      value={rivalUrl}
                      onChange={(event) => setRivalUrl(event.target.value)}
                      placeholder={t("siteCheck.compare.rivalPlaceholder")}
                      className="w-full min-w-0 rounded-xl border border-white/15 bg-black/25 px-4 py-3 text-base text-white placeholder:text-white/40 focus:border-(--accent) focus:outline-none"
                    />
                  </div>
                ) : null}
              </div>
              <button
                type="submit"
                disabled={isChecking}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-linear-to-r from-(--color-secondary-warm) to-(--accent) px-6 py-3 text-sm font-bold text-[#140814] transition-transform hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-70"
              >
                {isChecking ? (
                  <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <GaugeIcon className="size-4" aria-hidden="true" />
                )}
                {isChecking
                  ? t("siteCheck.checking")
                  : comparing
                    ? t("siteCheck.compare.submit")
                    : t("siteCheck.submit")}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <fieldset className="flex items-center gap-2">
                <legend className="sr-only">{t("siteCheck.strategy.label")}</legend>
                {(["mobile", "desktop"] as const).map((device) => {
                  const Icon = device === "mobile" ? SmartphoneIcon : MonitorIcon;
                  const isActive = strategy === device;
                  return (
                    <label
                      key={device}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-(--ring) ${
                        isActive
                          ? "border-(--accent)/70 bg-(--accent)/15 text-white"
                          : "border-white/15 text-white/70 hover:border-white/30"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`${inputId}-strategy`}
                        value={device}
                        checked={isActive}
                        onChange={() => setStrategy(device)}
                        disabled={isChecking}
                        className="sr-only"
                      />
                      <Icon className="size-4" aria-hidden="true" />
                      {t(`siteCheck.strategy.${device}`)}
                    </label>
                  );
                })}
              </fieldset>
              <button
                type="button"
                aria-pressed={comparing}
                onClick={() => setComparing((on) => !on)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${
                  comparing
                    ? "border-white/15 text-white/70 hover:border-white/30"
                    : "border-(--color-secondary-warm)/50 bg-(--color-secondary-warm)/10 text-(--color-secondary-warm) hover:border-(--color-secondary-warm)"
                }`}
              >
                {comparing ? (
                  <XIcon className="size-4" aria-hidden="true" />
                ) : (
                  <SwordsIcon className="size-4" aria-hidden="true" />
                )}
                {comparing ? t("siteCheck.compare.off") : t("siteCheck.compare.on")}
              </button>
            </div>
          </form>
        ) : null}

        <div ref={progressRef} aria-live="polite" className="mx-auto mt-8 max-w-2xl scroll-mt-28">
          {isChecking ? (
            <SiteCheckProgress
              steps={progressSteps}
              stepIndex={progressIndex}
              phase={phase}
              elapsedSeconds={elapsedSeconds}
            />
          ) : null}
          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100"
            >
              {errorSite && error !== "throttled"
                ? t(`siteCheck.compare.errorOn.${errorSite}`) + " "
                : null}
              {t(`siteCheck.errors.${error}`)}
            </p>
          ) : null}
        </div>
      </section>

      {result ? (
        <section className="mx-auto w-full max-w-5xl px-5 pb-16 sm:px-6 sm:pb-20">
          <div
            ref={resultRef}
            tabIndex={-1}
            className="fancy-card card-on-wide scroll-mt-28 rounded-3xl py-2 outline-none sm:p-8"
          >
            <p className="text-xs font-semibold tracking-[0.18em] text-(--color-secondary-warm) uppercase">
              {t("siteCheck.resultTitle")}
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight break-words text-white sm:text-3xl">
              {rival && ownResult
                ? t("siteCheck.compare.resultFor", {
                    own: hostOf(ownResult.finalUrl || ownResult.url),
                    competitor: hostOf(rival.finalUrl || rival.url),
                    device: t(`siteCheck.strategy.${result.strategy}`),
                  })
                : t("siteCheck.resultFor", {
                    host: hostOf(result.finalUrl || result.url),
                    device: t(`siteCheck.strategy.${result.strategy}`),
                  })}
            </h2>
            {rival && ownResult ? (
              <SiteCheckScoreboard
                own={ownResult}
                competitor={rival}
                ownHost={hostOf(ownResult.finalUrl || ownResult.url)}
                competitorHost={hostOf(rival.finalUrl || rival.url)}
                standing={comparison?.standing}
              />
            ) : verdict ? (
              <p
                className={`mt-4 inline-flex items-start gap-2.5 rounded-xl border px-4 py-2.5 text-sm leading-6 sm:text-base ${VERDICT_CLASS[verdict]}`}
              >
                <span
                  className={`mt-2 size-2 shrink-0 rounded-full ${VERDICT_DOT[verdict]}`}
                  aria-hidden="true"
                />
                {t(`siteCheck.verdict.${verdict}`)}
              </p>
            ) : null}

            <div ref={viewRef} className="scroll-mt-24">
              <SiteCheckViewPicker
                view={view}
                onSelect={openView}
                summaryState={
                  isSummarising
                    ? "loading"
                    : (rival ? comparison?.summary : summary)
                      ? "ready"
                      : "failed"
                }
                compare={Boolean(rival)}
                onPdf={() => void downloadPdf()}
                isMakingPdf={isMakingPdf}
              />
            </div>
            {pdfFailed ? (
              <p role="alert" className="mt-3 text-sm text-red-200">
                {t("siteCheck.pdf.failed")}
              </p>
            ) : null}

            <div>
              {view === "ai" && rival && ownResult ? (
                <div ref={summaryRef} className="mt-8 scroll-mt-20">
                  <SiteCheckComparison
                    comparison={comparison}
                    loading={isSummarising}
                    failed={summaryFailed}
                    ownHost={hostOf(ownResult.finalUrl || ownResult.url)}
                    competitorHost={hostOf(rival.finalUrl || rival.url)}
                  />
                </div>
              ) : view === "ai" ? (
                <div ref={summaryRef} className="mt-8 scroll-mt-20">
                  <SiteCheckSummary
                    summary={summary}
                    loading={isSummarising}
                    failed={summaryFailed}
                    onShowDetail={(ref) => {
                      setPendingItem(ref);
                      setView("tech");
                    }}
                  />
                </div>
              ) : null}

              {view === "tech" ? (
                <>
                  {rival && ownResult ? (
                    <div
                      role="group"
                      aria-label={t("siteCheck.compare.whichReport")}
                      className="mt-6 grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-black/20 p-1.5"
                    >
                      {(["own", "rival"] as const).map((which) => {
                        const site = which === "own" ? ownResult : rival;
                        const active = side === which;
                        return (
                          <button
                            key={which}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setSide(which)}
                            className={`min-w-0 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                              active
                                ? "bg-linear-135 from-(--color-secondary-warm)/20 to-(--accent)/25 text-white"
                                : "text-white/65 hover:bg-white/5 hover:text-white"
                            }`}
                          >
                            <span className="block text-[0.7rem] font-semibold tracking-wide uppercase opacity-75">
                              {t(
                                which === "own"
                                  ? "siteCheck.compare.own"
                                  : "siteCheck.compare.competitor"
                              )}
                            </span>
                            <span className="block truncate font-semibold">
                              {hostOf(site.finalUrl || site.url)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                  {/* Equal-width tiles, whatever the length of the label. */}
                  <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                    {SCORE_KEYS.map((key) => (
                      <li
                        key={key}
                        id={siteCheckAnchorId(`score.${key}`)}
                        className="grid scroll-mt-28 rounded-2xl [&>div]:w-full"
                      >
                        <LighthouseScoreRing
                          label={t(`siteCheck.scores.${key}`)}
                          score={result.scores[key] ?? 0}
                        />
                      </li>
                    ))}
                  </ul>

                  <div className="mt-8 grid gap-6 lg:grid-cols-2">
                    <div>
                      <div className="flex items-center gap-3">
                        <SectionIcon Icon={UsersIcon} />
                        <h3 className="text-lg font-semibold text-white">
                          {t("siteCheck.fieldTitle")}
                        </h3>
                      </div>
                      {result.field.length > 0 ? (
                        <>
                          <p className="mt-2 text-xs text-white/55">{t("siteCheck.fieldHint")}</p>
                          <ul className="mt-3 space-y-2">
                            {result.field.map((metric) => (
                              <li
                                key={metric.id}
                                id={siteCheckAnchorId(`field.${metric.id}`)}
                                className="flex scroll-mt-28 items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/4 px-4 py-3 text-sm"
                              >
                                <span className="text-white/80">
                                  {t(`siteCheck.fieldMetrics.${metric.id}`)}
                                </span>
                                <span className="flex shrink-0 items-center gap-2">
                                  <span className="font-semibold whitespace-nowrap text-white">
                                    {formatField(metric.id, metric.percentile, lang)}
                                  </span>
                                  {metric.category ? (
                                    <span
                                      className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                                        CATEGORY_CLASS[metric.category] ??
                                        "border-white/15 text-white/70"
                                      }`}
                                    >
                                      {t(`siteCheck.fieldCategory.${metric.category}`, {
                                        defaultValue: metric.category,
                                      })}
                                    </span>
                                  ) : null}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </>
                      ) : (
                        <p className="mt-2 text-sm leading-6 text-white/65">
                          {t("siteCheck.fieldNone")}
                        </p>
                      )}

                      {result.lab.length > 0 ? (
                        <>
                          <div className="mt-7 flex items-center gap-3">
                            <SectionIcon Icon={GaugeIcon} />
                            <h3 className="text-lg font-semibold text-white">
                              {t("siteCheck.labTitle")}
                            </h3>
                          </div>
                          <ul className="mt-3 divide-y divide-white/8 rounded-xl border border-white/10 bg-white/4 px-4">
                            {result.lab.map((metric) => {
                              const tone = labTone(metric.score);
                              return (
                                <li
                                  key={metric.id}
                                  id={siteCheckAnchorId(`metric.${metric.id}`)}
                                  className="flex scroll-mt-28 items-center justify-between gap-3 py-2.5 text-sm"
                                >
                                  <span className="flex items-center gap-2.5 text-white/75">
                                    <span
                                      className={`size-1.5 shrink-0 rounded-full ${tone.dot}`}
                                      aria-hidden="true"
                                    />
                                    {metric.title}
                                  </span>
                                  <span className={`font-semibold tabular-nums ${tone.text}`}>
                                    {metric.value}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        </>
                      ) : null}
                    </div>

                    <div>
                      <div className="flex items-center gap-3">
                        <SectionIcon Icon={RocketIcon} />
                        <h3 className="text-lg font-semibold text-white">
                          {t("siteCheck.opportunitiesTitle")}
                        </h3>
                      </div>
                      {result.opportunities.length > 0 ? (
                        <ol className="mt-3 space-y-2">
                          {result.opportunities.map((item, index) => (
                            <li
                              key={item.id}
                              id={siteCheckAnchorId(`opportunity.${item.id}`)}
                              className="flex scroll-mt-28 gap-3 rounded-xl border border-white/10 bg-white/4 px-4 py-3 text-sm transition-colors hover:border-white/20"
                            >
                              <span
                                className="flex size-7 shrink-0 items-center justify-center rounded-full bg-linear-135 from-(--color-secondary-warm) to-(--accent) text-xs font-bold text-[#140814] tabular-nums"
                                aria-hidden="true"
                              >
                                {index + 1}
                              </span>
                              <div className="min-w-0">
                                <p className="font-medium text-white">{item.title}</p>
                                <p className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-amber-300/30 bg-amber-400/10 px-2 py-0.5 text-xs font-semibold text-amber-200">
                                  <ZapIcon className="size-3" aria-hidden="true" />
                                  {item.savingsMs >= 100
                                    ? t("siteCheck.savings", {
                                        seconds: formatSeconds(item.savingsMs, lang),
                                      })
                                    : (item.clsSavings ?? 0) > 0
                                      ? t("siteCheck.clsSavings")
                                      : t("siteCheck.genericSavings")}
                                </p>
                              </div>
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <p className="mt-2 text-sm text-white/65">
                          {/* Only praise a page that actually scores well. */}
                          {(performance ?? 0) >= 90
                            ? t("siteCheck.noOpportunities")
                            : t("siteCheck.noOpportunitiesWeak")}
                        </p>
                      )}
                    </div>
                  </div>

                  {result.accessibilityIssues ? (
                    <div
                      id={siteCheckAnchorId("a11y")}
                      className="mt-8 scroll-mt-28 border-t border-white/10 pt-6"
                    >
                      <div className="flex items-center gap-3">
                        <SectionIcon Icon={AccessibilityIcon} />
                        <h3 className="text-lg font-semibold text-white">
                          {t("siteCheck.a11y.title")}
                        </h3>
                      </div>
                      <p className="mt-2 text-xs text-white/55">{t("siteCheck.a11y.hint")}</p>
                      {result.accessibilityIssues.length > 0 ? (
                        <ul className="mt-3 grid gap-2 lg:grid-cols-2">
                          {result.accessibilityIssues.map((issue) => (
                            <li
                              key={issue.id}
                              id={siteCheckAnchorId(`a11y.${issue.id}`)}
                              className="min-w-0 scroll-mt-28 rounded-xl border border-white/10 bg-white/4 px-4 py-3 text-sm"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <p className="min-w-0 font-medium break-words text-white">
                                  {issue.title}
                                </p>
                                {issue.count > 0 ? (
                                  <span className="shrink-0 rounded-full border border-rose-300/30 bg-rose-400/10 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-rose-200">
                                    {t("siteCheck.a11y.count", { count: issue.count })}
                                  </span>
                                ) : null}
                              </div>
                              {issue.description ? (
                                <p className="mt-1.5 text-xs leading-5 text-white/60">
                                  {issue.description}
                                </p>
                              ) : null}
                              {issue.examples.length > 0 ? (
                                <ul
                                  className="mt-2 space-y-1"
                                  aria-label={t("siteCheck.a11y.examples")}
                                >
                                  {issue.examples.map((example, index) => (
                                    <li key={index}>
                                      <code className="block truncate rounded-md bg-black/30 px-2 py-1 font-mono text-[11px] text-white/75">
                                        {example}
                                      </code>
                                    </li>
                                  ))}
                                </ul>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-3 text-sm text-white/65">{t("siteCheck.a11y.none")}</p>
                      )}
                    </div>
                  ) : null}

                  {result.screenshots ? (
                    <SiteCheckScreens
                      screenshots={result.screenshots}
                      strategy={result.strategy}
                      lang={lang}
                    />
                  ) : null}
                  {result.seo === null ? (
                    <p className="mt-8 border-t border-white/10 pt-6 text-sm text-white/65">
                      {t("siteCheck.audit.seoUnavailable")}
                    </p>
                  ) : result.seo ? (
                    <>
                      {result.seo.platform ? (
                        <SiteCheckPlatform platform={result.seo.platform} />
                      ) : null}
                      <SiteCheckAudit
                        group="seo"
                        items={result.seo.checks}
                        lang={lang}
                        note={
                          result.seo.clientRendered
                            ? t("siteCheck.audit.clientRendered")
                            : undefined
                        }
                      />
                    </>
                  ) : null}
                  {result.seo?.privacy && result.seo.privacy.length > 0 ? (
                    <SiteCheckAudit group="privacy" items={result.seo.privacy} lang={lang} />
                  ) : null}
                  {result.tech && result.tech.length > 0 ? (
                    <SiteCheckAudit group="tech" items={result.tech} lang={lang} />
                  ) : null}
                </>
              ) : null}
            </div>

            <div className="mt-6 flex flex-wrap gap-3 border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={() =>
                  void (rival && ownResult
                    ? compareSites(ownResult.url, rival.url, otherDevice, "other_device")
                    : check(result.url, otherDevice, "other_device"))
                }
                disabled={isChecking}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-white/85 transition-colors hover:border-white/30 hover:text-white disabled:opacity-60"
              >
                {otherDevice === "mobile" ? (
                  <SmartphoneIcon className="size-4" aria-hidden="true" />
                ) : (
                  <MonitorIcon className="size-4" aria-hidden="true" />
                )}
                {t("siteCheck.otherDevice", {
                  device: t(`siteCheck.strategy.${otherDevice}`).toLowerCase(),
                })}
              </button>
            </div>
          </div>

          <div className="fancy-card mt-6 flex flex-col items-start gap-6 rounded-3xl p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-tight text-balance text-white">
                {t("siteCheck.cta.title")}
              </h2>
              <p className="mt-2 text-base leading-7 text-white/75">{t("siteCheck.cta.text")}</p>
              <a
                href={localizePath("/projects", lang)}
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-(--accent) hover:text-(--primary)"
              >
                {t("siteCheck.cta.projects")}
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </a>
            </div>
            <ConversionCtaButton
              href={quoteFormHref(lang, undefined, { site: (ownResult ?? result).url })}
              onClick={() => trackEvent("quote_cta_click", { location: "site_check" })}
            >
              {t("siteCheck.cta.button")}
            </ConversionCtaButton>
          </div>
        </section>
      ) : null}

      <section className="mx-auto w-full max-w-5xl px-6 pb-12 sm:pb-16" data-reveal>
        <aside className="fancy-card rounded-3xl p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-linear-135 from-(--color-secondary-warm) to-(--accent) text-[#140814]">
              <LightbulbIcon className="size-5" aria-hidden="true" />
            </span>
            <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
              {t("siteCheck.didYouKnow.title")}
            </h2>
          </div>
          <ul className="mt-5 space-y-3">
            {didYouKnow.map((fact) => (
              <li key={fact} className="flex gap-3 text-sm leading-7 text-white/82 sm:text-base">
                <SmartphoneIcon
                  className="mt-1.5 size-4 shrink-0 text-(--accent)"
                  aria-hidden="true"
                />
                <span>{fact}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 border-t border-white/10 pt-4 text-xs text-white/50">
            {t("siteCheck.didYouKnow.sources")}{" "}
            <a
              href="https://gs.statcounter.com/platform-market-share/desktop-mobile-tablet/hungary"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 hover:text-white/80"
            >
              StatCounter
            </a>
            ,{" "}
            <a
              href="https://developers.google.com/search/blog/2023/10/mobile-first-is-here"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 hover:text-white/80"
            >
              Google Search Central
            </a>
          </p>
        </aside>
      </section>

      <section className="mx-auto w-full max-w-5xl px-6 pb-14 sm:pb-16" data-reveal>
        <h2 className="text-center text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          {t("siteCheck.about.title")}
        </h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {SCORE_KEYS.map((key) => {
            const Icon = ABOUT_ICONS[key];
            return (
              <li key={key} className="fancy-card flex gap-4 rounded-2xl p-5">
                <span className="fancy-tile flex size-11 shrink-0 items-center justify-center rounded-xl">
                  <Icon className="size-5 text-(--accent)" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-semibold text-white">{t(`siteCheck.scores.${key}`)}</h3>
                  <p className="mt-1 text-sm leading-6 text-white/75">
                    {t(`siteCheck.about.items.${key}`)}
                  </p>
                </div>
              </li>
            );
          })}
          {EXTRA_ABOUT.map(({ key, Icon }) => (
            // The odd one out spans the row instead of leaving a gap.
            <li
              key={key}
              className={`fancy-card flex gap-4 rounded-2xl p-5 ${key === "platform" ? "sm:col-span-2" : ""}`}
            >
              <span className="fancy-tile flex size-11 shrink-0 items-center justify-center rounded-xl">
                <Icon className="size-5 text-(--accent)" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-semibold text-white">{t(`siteCheck.about.titles.${key}`)}</h3>
                <p className="mt-1 text-sm leading-6 text-white/75">
                  {t(`siteCheck.about.items.${key}`)}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mx-auto mt-6 max-w-3xl text-center text-xs leading-5 text-white/50">
          {t("siteCheck.note")}
        </p>
      </section>

      <section className="mx-auto w-full max-w-3xl px-6 pb-14 sm:pb-16" data-reveal>
        <h2 className="text-center text-2xl font-semibold tracking-tight text-balance text-white sm:text-3xl">
          {t("siteCheck.guide.title")}
        </h2>
        <div className="mt-6 space-y-4 text-base leading-7 text-white/78">
          {guideParagraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <p className="mt-6 text-center">
          <a
            href={localizePath("/web-design", lang)}
            className="text-sm font-semibold text-(--accent) transition-colors hover:text-(--primary)"
          >
            {t("siteCheck.guide.webDesign")}
          </a>
        </p>
      </section>

      {faq.length > 0 ? (
        <section className="mx-auto w-full max-w-3xl px-6 pb-20 sm:pb-24" data-reveal>
          <JsonLd data={buildFaqJsonLd(faq)} />
          <h2 className="text-center text-2xl font-semibold tracking-tight text-balance text-white sm:text-3xl">
            {t("siteCheck.faq.title")}
          </h2>
          <div className="mt-6 space-y-3">
            {faq.map(({ q, a }) => (
              <details key={q} className="fancy-card group rounded-2xl p-5 open:pb-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-white [&::-webkit-details-marker]:hidden">
                  <h3 className="text-base sm:text-lg">{q}</h3>
                  <ChevronDownIcon
                    className="size-5 shrink-0 text-(--accent) transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-3 text-base leading-7 text-white/78">{a}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
