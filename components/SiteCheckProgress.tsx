import { CheckIcon, SparklesIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import "./SiteCheckProgress.css";

export type SiteCheckPhase = "measuring" | "summarising";

// While a check runs: one card with every step of the work, the measuring
// steps first and the AI summary last, so the visitor sees what is going on
// and that the results and their summary arrive together. Beside it a small
// animated scene: a browser window being scanned, then "written" by the AI.
// The measuring steps move along on a timer (the check has no real progress
// to report); the AI step starts for real once the measured results are in.
export function SiteCheckProgress({
  steps,
  stepIndex,
  phase,
  elapsedSeconds,
}: {
  steps: string[];
  stepIndex: number;
  phase: SiteCheckPhase;
  elapsedSeconds: number;
}) {
  const { t } = useTranslation();
  const all = [...steps, t("siteCheck.progressAi")];
  const active = phase === "summarising" ? all.length - 1 : Math.min(stepIndex, steps.length - 1);
  // Measuring fills up to 80 %, the summary the rest; never 100 % while busy.
  const percent =
    phase === "summarising"
      ? 88
      : Math.round(((Math.max(active, 0) + 0.5) / Math.max(steps.length, 1)) * 80);

  return (
    <div
      className="fancy-card grid gap-5 rounded-3xl p-5 text-left sm:grid-cols-[minmax(0,15rem)_1fr] sm:items-center sm:gap-6 sm:p-6"
      role="status"
      aria-busy="true"
      aria-label={all[active] ?? ""}
    >
      <div className="scp-stage mx-auto w-full max-w-60" data-phase={phase} aria-hidden="true">
        <span className="scp-blob scp-blob--amber" />
        <span className="scp-blob scp-blob--pink" />
        <span className="scp-blob scp-blob--violet" />
        <div className="scp-orbit scp-orbit--slow">
          <span className="scp-spark" />
          <span className="scp-spark" />
          <span className="scp-spark" />
        </div>
        <div className="scp-window">
          <div className="scp-bar">
            <i />
            <i />
            <i />
          </div>
          <div className="scp-body">
            <span className="scp-line scp-line--hero" />
            <span className="scp-line" />
            <span className="scp-line" />
            <span className="scp-line" />
            <span className="scp-line" />
          </div>
          <span className="scp-beam" />
        </div>
        <div className="scp-orbit">
          <span className="scp-spark" />
          <span className="scp-spark" />
          <span className="scp-spark" />
        </div>
      </div>

      <div className="min-w-0">
        <div className="flex items-center justify-between gap-3">
          <p className="bg-linear-90 from-(--color-secondary-warm) via-[#ff4fa3] to-[#c4a1ff] bg-clip-text text-base font-semibold text-transparent">
            {phase === "summarising"
              ? t("siteCheck.progressAiTitle")
              : t("siteCheck.progressTitle")}
          </p>
          <span
            className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs whitespace-nowrap text-white/65 tabular-nums"
            aria-hidden="true"
          >
            {t("siteCheck.progressElapsed", { seconds: elapsedSeconds })}
          </span>
        </div>

        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
          <div className="scp-bar-fill" style={{ width: `${percent}%` }} />
        </div>

        <ol className="mt-4 space-y-2.5">
          {all.map((label, index) => {
            const isAi = index === all.length - 1;
            const state = index < active ? "done" : index === active ? "active" : "pending";
            return (
              <li
                key={label}
                className={`flex items-center gap-3 text-sm transition-colors duration-500 ${
                  state === "pending"
                    ? "text-white/40"
                    : state === "active"
                      ? "text-white"
                      : "text-white/70"
                }`}
                aria-current={state === "active" ? "step" : undefined}
              >
                <span
                  key={state}
                  className={`scp-step-enter flex size-6 shrink-0 items-center justify-center rounded-full border ${
                    state === "done"
                      ? "border-emerald-300/50 bg-emerald-400/15 text-emerald-200"
                      : state === "active"
                        ? isAi
                          ? "border-fuchsia-300/60 bg-linear-135 from-(--accent)/30 to-violet-500/30 text-fuchsia-100 shadow-[0_0_14px_rgb(255_0_127/0.55)]"
                          : "border-(--color-secondary-warm)/70 bg-(--color-secondary-warm)/15 text-(--color-secondary-warm) shadow-[0_0_12px_rgb(245_158_11/0.45)]"
                        : "border-white/15 text-white/35"
                  }`}
                  aria-hidden="true"
                >
                  {state === "done" ? (
                    <CheckIcon className="size-3.5" />
                  ) : isAi ? (
                    <SparklesIcon
                      className={`size-3.5 ${state === "active" ? "animate-pulse" : ""}`}
                    />
                  ) : state === "active" ? (
                    <span className="size-3 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
                  ) : (
                    <span className="size-1.5 rounded-full bg-current" />
                  )}
                </span>
                <span className={state === "active" ? "font-medium" : undefined}>{label}</span>
                {state === "done" ? (
                  <span className="sr-only">{t("siteCheck.progressDone")}</span>
                ) : null}
              </li>
            );
          })}
        </ol>

        <p className="mt-4 text-xs text-white/55">{t("siteCheck.progressHint")}</p>
      </div>
    </div>
  );
}
