import { ArrowDownIcon, SparklesIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { SiteCheckEffort, SiteCheckSummary as Summary } from "@/src/services/siteCheckService";
import { scrollToSiteCheckItem } from "@/src/siteCheckAnchors";
import { prefersReducedMotion } from "@/src/prefersReducedMotion";

const EFFORT_CLASS: Record<SiteCheckEffort, string> = {
  small: "border-emerald-300/35 bg-emerald-400/10 text-emerald-200",
  medium: "border-amber-300/35 bg-amber-400/10 text-amber-200",
  large: "border-rose-300/40 bg-rose-500/12 text-rose-200",
};

// "In plain words": the AI summary above the measured results. While it is
// being written a skeleton holds its place; when none could be written
// (Gemini failing, timing out) a short note says so. Each action jumps to the first
// measured item it refers to.
export function SiteCheckSummary({
  summary,
  loading,
  failed = false,
  onShowDetail,
}: {
  summary: Summary | null;
  loading: boolean;
  failed?: boolean;
  // Where "show the measured result" leads; by default it scrolls there.
  onShowDetail?: (ref: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <div aria-live="polite" aria-busy={loading}>
      {loading ? (
        <section
          className="mt-8 rounded-2xl border-l-2 border-(--accent)/70 bg-white/[0.035] py-5 pr-4 pl-5 sm:pr-6 sm:pl-6"
          aria-label={t("siteCheck.summary.title")}
        >
          <p className="flex items-center gap-2 text-sm font-medium text-white/75">
            <SparklesIcon className="size-4 animate-pulse text-(--accent)" aria-hidden="true" />
            {t("siteCheck.summary.loading")}
          </p>
          <div className="mt-4 space-y-2.5" aria-hidden="true">
            <div className="h-3 w-full animate-pulse rounded-full bg-white/10" />
            <div className="h-3 w-11/12 animate-pulse rounded-full bg-white/10" />
            <div className="h-3 w-3/4 animate-pulse rounded-full bg-white/10" />
          </div>
        </section>
      ) : summary ? (
        <section
          className="mt-8 rounded-2xl border-l-2 border-(--accent)/70 bg-white/[0.035] py-5 pr-4 pl-5 sm:pr-6 sm:pl-6"
          aria-labelledby="site-check-summary-title"
        >
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-linear-135 from-(--color-secondary-warm) to-(--accent) text-[#140814]">
              <SparklesIcon className="size-5" aria-hidden="true" />
            </span>
            <h3 id="site-check-summary-title" className="text-lg font-semibold text-white">
              {t("siteCheck.summary.title")}
            </h3>
          </div>
          <div className="mt-3 space-y-3 text-base leading-7 text-pretty text-white/85">
            {summary.summary
              .split(/\n\s*\n/)
              .map((paragraph) => paragraph.trim())
              .filter(Boolean)
              .map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
          </div>

          {summary.actions.length > 0 ? (
            <>
              <h4 className="mt-5 text-sm font-semibold tracking-wide text-white/70 uppercase">
                {t("siteCheck.summary.actionsTitle")}
              </h4>
              <ol className="mt-2 divide-y divide-white/8">
                {summary.actions.map((action, index) => (
                  <li key={`${index}-${action.title}`}>
                    <button
                      type="button"
                      onClick={() =>
                        onShowDetail
                          ? onShowDetail(action.refs[0])
                          : scrollToSiteCheckItem(action.refs[0], !prefersReducedMotion())
                      }
                      className="-mx-2 flex w-[calc(100%+1rem)] gap-3 rounded-xl px-2 py-4 text-left text-sm transition-colors hover:bg-white/5 focus-visible:bg-white/8"
                    >
                      <span
                        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-linear-135 from-(--color-secondary-warm) to-(--accent) text-xs font-bold text-[#140814] tabular-nums"
                        aria-hidden="true"
                      >
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-white">
                          {action.title}
                          <span
                            className={`rounded-full border px-2 py-px text-[0.68rem] font-semibold tracking-wide ${EFFORT_CLASS[action.effort]}`}
                          >
                            {t(`siteCheck.summary.effort.${action.effort}`)}
                          </span>
                        </span>
                        <span className="mt-1 block leading-6 text-white/72">{action.why}</span>
                        {action.how ? (
                          <span className="mt-1.5 block leading-6 text-white/85">
                            <span className="font-semibold text-(--color-secondary-warm)">
                              {t("siteCheck.summary.how")}{" "}
                            </span>
                            {action.how}
                          </span>
                        ) : null}
                        <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-(--accent)">
                          <ArrowDownIcon className="size-3" aria-hidden="true" />
                          {t("siteCheck.summary.showDetail")}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </>
          ) : null}

          <p className="mt-4 text-xs text-white/50">{t("siteCheck.summary.aiNote")}</p>
        </section>
      ) : failed ? (
        <p className="mt-6 flex items-start gap-2.5 rounded-2xl border border-amber-300/30 bg-amber-400/8 px-4 py-3 text-sm leading-6 text-amber-100/90">
          <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
          {t("siteCheck.summary.failed")}
        </p>
      ) : null}
    </div>
  );
}
