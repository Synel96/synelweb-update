import { useEffect, useState, type ReactNode } from "react";
import { ArrowDownIcon, SparklesIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type {
  SiteCheckAction,
  SiteCheckEffort,
  SiteCheckSummary as Summary,
} from "@/src/services/siteCheckService";
import { scrollToSiteCheckItem } from "@/src/siteCheckAnchors";
import { prefersReducedMotion } from "@/src/prefersReducedMotion";
import "./SiteCheckSummary.css";

const EFFORT_CLASS: Record<SiteCheckEffort, string> = {
  small: "border-emerald-300/35 bg-emerald-400/10 text-emerald-200",
  medium: "border-amber-300/35 bg-amber-400/10 text-amber-200",
  large: "border-rose-300/40 bg-rose-500/12 text-rose-200",
};

// Summaries already "typed" once: switching tabs back shows them at once.
const typedOnce = new WeakSet<Summary>();

type Message =
  | { kind: "text"; text: string }
  | { kind: "actionsIntro" }
  | { kind: "action"; action: SiteCheckAction; index: number };

function messagesOf(summary: Summary): Message[] {
  const paragraphs = summary.summary
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((text): Message => ({ kind: "text", text }));
  if (summary.actions.length === 0) return paragraphs;
  return [
    ...paragraphs,
    { kind: "actionsIntro" },
    ...summary.actions.map((action, index): Message => ({ kind: "action", action, index })),
  ];
}

// How long "typing…" shows before a message: longer ones take a little more.
function typingMs(message: Message) {
  const length =
    message.kind === "text"
      ? message.text.length
      : message.kind === "action"
        ? message.action.why.length
        : 20;
  return Math.min(1500, 450 + length * 4);
}

function Avatar({ small = false }: { small?: boolean }) {
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center rounded-full bg-linear-135 from-(--color-secondary-warm) via-(--accent) to-violet-500 text-[#140814] shadow-[0_0_18px_rgb(255_0_127/0.45)] ${
        small ? "size-7" : "size-11"
      }`}
      aria-hidden="true"
    >
      <SparklesIcon className={small ? "size-3.5" : "size-5"} />
    </span>
  );
}

function Bubble({ children, first = false }: { children: ReactNode; first?: boolean }) {
  return (
    <div className="syna-in flex items-end gap-2.5">
      <span className="hidden w-7 shrink-0 sm:block">{first ? <Avatar small /> : null}</span>
      <div className="max-w-full min-w-0 rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.06] px-4 py-3 text-[0.95rem] leading-7 text-pretty text-white/88 sm:max-w-[85%]">
        {children}
      </div>
    </div>
  );
}

function Typing({ label }: { label?: string }) {
  return (
    <div className="syna-in flex items-end gap-2.5" aria-hidden={label ? undefined : true}>
      <span className="hidden w-7 shrink-0 sm:block">
        <Avatar small />
      </span>
      <div className="flex items-center gap-3 rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.06] px-4 py-3">
        <span className="flex gap-1">
          <span className="syna-dot" />
          <span className="syna-dot [animation-delay:0.15s]" />
          <span className="syna-dot [animation-delay:0.3s]" />
        </span>
        {label ? <span className="text-sm text-white/65">{label}</span> : null}
      </div>
    </div>
  );
}

// The AI summary as a chat with Syna, the site check's AI assistant: the
// summary's paragraphs and then the actions arrive one by one, each after a
// moment of "typing…". While it is being written Syna is typing; when none
// could be written Syna says so. Each action leads to the first measured item
// it refers to.
export function SiteCheckSummary({
  summary,
  loading,
  failed = false,
  onShowDetail,
  animate = import.meta.env.MODE !== "test",
}: {
  summary: Summary | null;
  loading: boolean;
  failed?: boolean;
  // Where "show the measured result" leads; by default it scrolls there.
  onShowDetail?: (ref: string) => void;
  animate?: boolean;
}) {
  const { t } = useTranslation();
  const messages = summary ? messagesOf(summary) : [];
  const typeIt = animate && summary !== null && !typedOnce.has(summary) && !prefersReducedMotion();
  const [shown, setShown] = useState(typeIt ? 0 : messages.length);

  useEffect(() => {
    if (!summary) return;
    if (!typeIt) {
      setShown(messages.length);
      return;
    }
    if (shown >= messages.length) {
      typedOnce.add(summary);
      return;
    }
    const timer = window.setTimeout(
      () => setShown((count) => count + 1),
      typingMs(messages[shown])
    );
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- messages follow summary
  }, [summary, shown, typeIt]);

  if (!loading && !summary && !failed) return null;

  return (
    <section
      className="flex min-h-[calc(100svh-6rem)] flex-col overflow-hidden rounded-3xl border border-white/10 bg-linear-180 from-white/[0.05] to-white/[0.02]"
      aria-labelledby="site-check-summary-title"
    >
      <header className="flex items-center gap-3 border-b border-white/8 bg-white/[0.03] px-4 py-3 sm:px-5">
        <Avatar />
        <div className="min-w-0">
          <h3 id="site-check-summary-title" className="text-base font-semibold text-white">
            {t("siteCheck.summary.assistant")}
          </h3>
          <p className="flex items-center gap-1.5 text-xs text-white/60">
            <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            {t("siteCheck.summary.assistantRole")}
          </p>
        </div>
      </header>

      <div
        className="flex-1 space-y-2.5 px-3 py-4 sm:px-5 sm:py-5"
        role="log"
        aria-live="polite"
        aria-busy={loading || shown < messages.length}
      >
        {loading ? (
          <Typing label={t("siteCheck.summary.loading")} />
        ) : summary ? (
          <>
            {messages.slice(0, shown).map((message, position) => {
              const first = position === 0 || messages[position - 1].kind !== message.kind;
              if (message.kind === "text") {
                return (
                  <Bubble key={position} first={position === 0}>
                    <p>{message.text}</p>
                  </Bubble>
                );
              }
              if (message.kind === "actionsIntro") {
                return (
                  <Bubble key={position} first={first}>
                    <p className="font-semibold text-white">
                      {t("siteCheck.summary.actionsTitle")}
                    </p>
                  </Bubble>
                );
              }
              const { action, index } = message;
              return (
                <Bubble key={position}>
                  <button
                    type="button"
                    onClick={() =>
                      onShowDetail
                        ? onShowDetail(action.refs[0])
                        : scrollToSiteCheckItem(action.refs[0], !prefersReducedMotion())
                    }
                    className="flex w-full gap-3 text-left text-sm"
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
                        <span className="mt-1.5 block leading-6 text-white/88">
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
                </Bubble>
              );
            })}
            {shown < messages.length ? <Typing /> : null}
          </>
        ) : (
          <Bubble first>
            <p>{t("siteCheck.summary.failed")}</p>
          </Bubble>
        )}
      </div>

      {summary && shown >= messages.length ? (
        <p className="border-t border-white/8 px-4 py-3 text-xs text-white/50 sm:px-5">
          {t("siteCheck.summary.aiNote")}
        </p>
      ) : null}
    </section>
  );
}
