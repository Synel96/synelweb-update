import { CrownIcon, ScaleIcon, ThumbsUpIcon, TrophyIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type {
  SiteCheckComparison as Comparison,
  SiteCheckPoint,
  SiteCheckResult,
  SiteCheckVerdict,
} from "@/src/services/siteCheckService";
import { SynaAvatar as Avatar, SynaBubble as Bubble, SynaTyping as Typing } from "./Syna";

const SCORE_KEYS = ["performance", "accessibility", "bestPractices", "seo"] as const;

function tone(score: number | null) {
  if (score === null) return "text-white/60";
  if (score >= 90) return "text-emerald-300";
  if (score >= 50) return "text-amber-300";
  return "text-rose-300";
}

const VERDICT_CLASS: Record<SiteCheckVerdict, string> = {
  own: "border-emerald-300/40 bg-emerald-400/12 text-emerald-100",
  competitor: "border-amber-300/40 bg-amber-400/12 text-amber-100",
  even: "border-sky-300/40 bg-sky-400/12 text-sky-100",
};

// The two sites' four scores side by side, the better one marked.
export function SiteCheckScoreboard({
  own,
  competitor,
  ownHost,
  competitorHost,
}: {
  own: SiteCheckResult;
  competitor: SiteCheckResult;
  ownHost: string;
  competitorHost: string;
}) {
  const { t } = useTranslation();
  const cell = (score: number | null, other: number | null) => {
    const wins = score !== null && other !== null && score > other;
    return (
      <td className="px-3 py-2.5 text-right sm:px-4">
        <span
          className={`inline-flex items-center justify-end gap-1.5 font-semibold tabular-nums ${tone(score)}`}
        >
          {wins ? (
            <CrownIcon
              className="size-3.5 text-(--color-secondary-warm)"
              aria-label={t("siteCheck.compare.better")}
            />
          ) : null}
          {score ?? "–"}
        </span>
      </td>
    );
  };
  return (
    <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-white/4">
      <table className="w-full table-fixed text-sm">
        <caption className="sr-only">{t("siteCheck.compare.scoreboard")}</caption>
        <thead>
          <tr className="border-b border-white/10 text-xs text-white/60">
            <th scope="col" className="w-[40%] px-3 py-2.5 text-left font-medium sm:px-4">
              <span className="sr-only">{t("siteCheck.compare.score")}</span>
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold sm:px-4">
              <span className="block text-[0.7rem] font-medium tracking-wide text-(--accent) uppercase">
                {t("siteCheck.compare.own")}
              </span>
              <span className="block truncate text-white">{ownHost}</span>
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold sm:px-4">
              <span className="block text-[0.7rem] font-medium tracking-wide text-white/55 uppercase">
                {t("siteCheck.compare.competitor")}
              </span>
              <span className="block truncate text-white">{competitorHost}</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/8">
          {SCORE_KEYS.map((key) => (
            <tr key={key}>
              <th scope="row" className="px-3 py-2.5 text-left font-normal text-white/80 sm:px-4">
                {t(`siteCheck.scores.${key}`)}
              </th>
              {cell(own.scores[key], competitor.scores[key])}
              {cell(competitor.scores[key], own.scores[key])}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Points({ points, Icon }: { points: SiteCheckPoint[]; Icon: typeof ThumbsUpIcon }) {
  return (
    <ul className="mt-2 space-y-2.5">
      {points.map((point) => (
        <li key={point.title} className="flex gap-2.5 text-sm">
          <Icon className="mt-1 size-4 shrink-0 text-(--color-secondary-warm)" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block font-semibold text-white">{point.title}</span>
            <span className="block leading-6 text-white/72">{point.detail}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

// Syna compares the two sites: the verdict, a few paragraphs, then where
// each one is ahead. While it is being written Syna is typing; when none
// could be written she says so.
export function SiteCheckComparison({
  comparison,
  loading,
  failed = false,
  ownHost,
  competitorHost,
}: {
  comparison: Comparison | null;
  loading: boolean;
  failed?: boolean;
  ownHost: string;
  competitorHost: string;
}) {
  const { t } = useTranslation();
  if (!loading && !comparison && !failed) return null;
  const paragraphs = comparison
    ? comparison.summary
        .split(/\n\s*\n/)
        .map((paragraph) => paragraph.trim())
        .filter(Boolean)
    : [];

  return (
    <section
      className="flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-linear-180 from-white/[0.05] to-white/[0.02]"
      aria-labelledby="site-check-compare-title"
    >
      <header className="flex items-center gap-3 border-b border-white/8 bg-white/[0.03] px-4 py-3 sm:px-5">
        <Avatar />
        <div className="min-w-0">
          <h3 id="site-check-compare-title" className="text-base font-semibold text-white">
            {t("siteCheck.summary.assistant")}
          </h3>
          <p className="flex items-center gap-1.5 text-xs text-white/60">
            <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            {t("siteCheck.compare.assistantRole")}
          </p>
        </div>
      </header>

      <div
        className="flex-1 space-y-2.5 px-3 py-4 sm:px-5 sm:py-5"
        role="log"
        aria-live="polite"
        aria-busy={loading}
      >
        {loading ? (
          <Typing label={t("siteCheck.compare.loading")} />
        ) : comparison ? (
          <>
            <Bubble first>
              <p
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-semibold ${VERDICT_CLASS[comparison.verdict]}`}
              >
                {comparison.verdict === "even" ? (
                  <ScaleIcon className="size-4" aria-hidden="true" />
                ) : (
                  <TrophyIcon className="size-4" aria-hidden="true" />
                )}
                {t(`siteCheck.compare.verdict.${comparison.verdict}`, {
                  own: ownHost,
                  competitor: competitorHost,
                })}
              </p>
            </Bubble>
            {paragraphs.map((text, index) => (
              <Bubble key={index}>
                <p>{text}</p>
              </Bubble>
            ))}
            {comparison.ownStrengths.length > 0 ? (
              <Bubble>
                <p className="font-semibold text-white">
                  {t("siteCheck.compare.ownStrengths", { host: ownHost })}
                </p>
                <Points points={comparison.ownStrengths} Icon={ThumbsUpIcon} />
              </Bubble>
            ) : null}
            {comparison.competitorStrengths.length > 0 ? (
              <Bubble>
                <p className="font-semibold text-white">
                  {t("siteCheck.compare.competitorStrengths", { host: competitorHost })}
                </p>
                <Points points={comparison.competitorStrengths} Icon={CrownIcon} />
              </Bubble>
            ) : null}
          </>
        ) : (
          <Bubble first>
            <p>{t("siteCheck.compare.failed")}</p>
          </Bubble>
        )}
      </div>

      {comparison ? (
        <p className="border-t border-white/8 px-4 py-3 text-xs text-white/50 sm:px-5">
          {t("siteCheck.compare.aiNote")}
        </p>
      ) : null}
    </section>
  );
}
