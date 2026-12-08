import { FileDownIcon, ListChecksIcon, LoaderCircleIcon, SparklesIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

export type SiteCheckView = "ai" | "tech";
export type SiteCheckSummaryState = "loading" | "ready" | "failed";

// After a check: three ways on, as three cards. The plain-language AI
// summary, the technical report with every measured value, or the PDF. Once
// a view is chosen, the cards stay above it as tabs to switch between them.
export function SiteCheckViewPicker({
  view,
  onSelect,
  summaryState,
  onPdf,
  isMakingPdf,
  compare = false,
}: {
  view: SiteCheckView | null;
  onSelect: (view: SiteCheckView) => void;
  summaryState: SiteCheckSummaryState;
  onPdf: () => void;
  isMakingPdf: boolean;
  // Two sites compared: the AI card is the comparison, the report has both.
  compare?: boolean;
}) {
  const { t } = useTranslation();
  const text = (key: string) =>
    t(compare ? `siteCheck.compare.views.${key}` : `siteCheck.views.${key}`);
  const compact = view !== null;

  const card = (active: boolean) =>
    `group flex w-full items-start gap-3 rounded-2xl border text-left transition-all duration-300 focus-visible:outline-2 focus-visible:outline-(--ring) ${
      compact ? "px-3.5 py-3" : "p-4 sm:p-5"
    } ${
      active
        ? "border-(--accent)/70 bg-linear-135 from-(--color-secondary-warm)/15 to-(--accent)/20 shadow-[0_10px_30px_-12px_rgb(255_0_127/0.55)]"
        : "border-white/12 bg-white/4 hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/7"
    }`;
  const icon = (gradient: string) =>
    `flex shrink-0 items-center justify-center rounded-xl text-[#140814] ${
      compact ? "size-8" : "size-11"
    } ${gradient}`;

  return (
    <div className="mt-6">
      {!compact ? (
        <p className="mb-3 text-sm font-medium text-white/70">{t("siteCheck.views.prompt")}</p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          aria-pressed={view === "ai"}
          onClick={() => onSelect("ai")}
          className={card(view === "ai")}
        >
          <span className={icon("bg-linear-135 from-(--color-secondary-warm) to-(--accent)")}>
            <SparklesIcon className={compact ? "size-4" : "size-5"} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-white">{text("ai")}</span>
            {!compact ? (
              <span className="mt-1 block text-sm leading-6 text-white/65">{text("aiText")}</span>
            ) : null}
            <span
              className={`mt-1 inline-flex items-center gap-1.5 text-xs font-semibold ${
                summaryState === "ready"
                  ? "text-emerald-300"
                  : summaryState === "failed"
                    ? "text-amber-300"
                    : "text-white/60"
              }`}
            >
              {summaryState === "loading" ? (
                <LoaderCircleIcon className="size-3 animate-spin" aria-hidden="true" />
              ) : null}
              {t(`siteCheck.views.aiState.${summaryState}`)}
            </span>
          </span>
        </button>

        <button
          type="button"
          aria-pressed={view === "tech"}
          onClick={() => onSelect("tech")}
          className={card(view === "tech")}
        >
          <span className={icon("bg-linear-135 from-sky-300 to-violet-400")}>
            <ListChecksIcon className={compact ? "size-4" : "size-5"} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-white">{t("siteCheck.views.tech")}</span>
            {!compact ? (
              <span className="mt-1 block text-sm leading-6 text-white/65">{text("techText")}</span>
            ) : null}
          </span>
        </button>

        <button
          type="button"
          onClick={onPdf}
          disabled={isMakingPdf}
          className={`${card(false)} disabled:cursor-wait disabled:opacity-70`}
        >
          <span className={icon("bg-linear-135 from-emerald-300 to-teal-400")}>
            {isMakingPdf ? (
              <LoaderCircleIcon
                className={`${compact ? "size-4" : "size-5"} animate-spin`}
                aria-hidden="true"
              />
            ) : (
              <FileDownIcon className={compact ? "size-4" : "size-5"} aria-hidden="true" />
            )}
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-white">
              {isMakingPdf ? t("siteCheck.pdf.generating") : t("siteCheck.pdf.button")}
            </span>
            {!compact ? (
              <span className="mt-1 block text-sm leading-6 text-white/65">{text("pdfText")}</span>
            ) : null}
          </span>
        </button>
      </div>
    </div>
  );
}
