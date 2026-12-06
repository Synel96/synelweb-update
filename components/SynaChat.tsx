import { Fragment, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ArrowRightIcon, RotateCcwIcon, SendHorizontalIcon, XIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { trackEvent } from "@/src/analytics";
import { synaAndorPhotoEnabled } from "@/src/features";
import type { SupportedLang } from "@/src/i18n-config";
import { localizePath } from "@/src/localizedRoutes";
import { quoteFormHref } from "@/src/quoteForm";
import {
  askSyna,
  MAX_SYNA_MESSAGES,
  MAX_SYNA_QUESTION,
  type SynaCta,
  type SynaMessage,
} from "@/src/services/assistantService";
import { SynaAvatar, SynaBubble, SynaTyping, SynaUserBubble } from "./Syna";
import { SynaQuoteCard } from "./SynaQuoteCard";

type Entry = SynaMessage & { cta?: SynaCta; declined?: boolean; brief?: string };

// After turning down an off-topic question, Syna can send a photo of Andor,
// Szilveszter's cat (off unless VITE_SYNA_ANDOR=true, see src/features.ts).
const ANDOR_PHOTO = "/syna/andor.webp";
type Problem = "failed" | "busy" | "tooLong" | null;

function ctaHref(cta: SynaCta, lang: SupportedLang) {
  if (cta === "quote") return quoteFormHref(lang);
  if (cta === "contact") return localizePath("/contact", lang);
  if (cta === "services") return localizePath("/services", lang);
  if (cta === "siteCheck") return localizePath("/site-check", lang);
  return null;
}

// Syna live: a chat window where visitors ask about SynelWeb. She greets
// them, offers a few questions to start with, and answers each question
// (Google Gemini, through the backend); under an answer she may offer the
// next step, such as asking for a quote. A conversation holds at most
// MAX_SYNA_MESSAGES messages; then she offers a new one.
//
// On the chatbot page it is a card; as the floating assistant (`fill`) it
// fills its panel, with a close button (`onClose`).
export function SynaChat({
  lang,
  fill = false,
  onClose,
  autoFocus = false,
}: {
  lang: SupportedLang;
  fill?: boolean;
  onClose?: () => void;
  autoFocus?: boolean;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const inputId = useId();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const suggestions = t("aiChatbotPage.chat.suggestions", { returnObjects: true });
  // Room for one more question and its answer?
  const full = entries.length + 2 > MAX_SYNA_MESSAGES || problem === "tooLong";
  // The quote card goes under her latest answer that offers one, only there.
  const quoteCardAt = entries.reduce(
    (found, entry, index) => (entry.role === "assistant" && entry.brief ? index : found),
    -1
  );

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  // Keep the newest message in view, inside the chat window only.
  const scrollToEnd = () => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  };
  useEffect(scrollToEnd, [entries, pending, problem]);

  const send = async (text: string) => {
    const question = text.trim().slice(0, MAX_SYNA_QUESTION);
    if (!question || pending || full) return;
    const conversation: Entry[] = [...entries, { role: "user", text: question }];
    setEntries(conversation);
    setDraft("");
    setProblem(null);
    setPending(true);
    const answer = await askSyna(
      conversation.map(({ role, text: message }) => ({ role, text: message })),
      lang
    );
    setPending(false);
    trackEvent("syna_question", {
      result:
        answer.kind === "reply" ? "reply" : answer.kind === "tooLong" ? "too_long" : answer.kind,
    });
    if (answer.kind === "reply") {
      setEntries([
        ...conversation,
        {
          role: "assistant",
          text: answer.reply,
          cta: answer.cta,
          declined: answer.declined,
          brief: answer.brief,
        },
      ]);
    } else {
      // Unanswered: the question goes back into the box, to ask again.
      setEntries(entries);
      setDraft(question);
      setProblem(answer.kind);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void send(draft);
  };

  const restart = () => {
    setEntries([]);
    setProblem(null);
    setDraft("");
    inputRef.current?.focus();
  };

  return (
    <section
      className={`flex flex-col overflow-hidden ${
        fill ? "h-full bg-[#120a16]/95 backdrop-blur-xl" : "fancy-card rounded-3xl"
      }`}
      aria-labelledby={titleId}
    >
      <header className="flex items-center gap-3 border-b border-white/8 bg-white/[0.03] px-4 py-3 sm:px-5">
        <SynaAvatar />
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-base font-semibold text-white">
            {t("siteCheck.summary.assistant")}
          </h2>
          <p className="flex items-center gap-1.5 text-xs text-white/60">
            <span className="size-1.5 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
            {t("aiChatbotPage.chat.role")}
          </p>
        </div>
        {entries.length > 0 ? (
          <button
            type="button"
            onClick={restart}
            className={`inline-flex items-center gap-1.5 rounded-full border border-white/12 p-2 text-xs font-semibold text-white/75 transition-colors hover:border-white/30 hover:text-white ${fill ? "" : "sm:px-3 sm:py-1.5"}`}
          >
            <RotateCcwIcon className="size-3.5" aria-hidden="true" />
            <span className={fill ? "sr-only" : "sr-only sm:not-sr-only"}>
              {t("aiChatbotPage.chat.restart")}
            </span>
          </button>
        ) : null}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label={t("aiChatbotPage.chat.close")}
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-white/12 text-white/75 transition-colors hover:border-white/30 hover:text-white"
          >
            <XIcon className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </header>

      <div
        ref={logRef}
        className={`${
          // In the floating panel the page behind must not move; on a page,
          // scrolling over the chat goes on to the page at its ends.
          fill ? "min-h-0 flex-1 overscroll-contain" : "h-[min(30rem,60svh)]"
        } space-y-2.5 overflow-y-auto px-3 py-4 sm:px-5 sm:py-5`}
        role="log"
        aria-live="polite"
        aria-busy={pending}
      >
        <SynaBubble first>
          <p>{t("aiChatbotPage.chat.greeting")}</p>
        </SynaBubble>

        {entries.map((entry, index) => {
          if (entry.role === "user") {
            return <SynaUserBubble key={index}>{entry.text}</SynaUserBubble>;
          }
          const href = entry.cta ? ctaHref(entry.cta, lang) : null;
          return (
            <Fragment key={index}>
              <SynaBubble first={entries[index - 1]?.role === "user"}>
                <p className="whitespace-pre-line">{entry.text}</p>
                {index === quoteCardAt && entry.brief ? (
                  <SynaQuoteCard key={`quote-${index}`} brief={entry.brief} lang={lang} />
                ) : href && entry.cta ? (
                  <a
                    href={href}
                    onClick={() =>
                      entry.cta === "quote"
                        ? trackEvent("quote_cta_click", { location: "syna_chat" })
                        : undefined
                    }
                    className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-(--color-secondary-warm) transition-colors hover:text-(--accent)"
                  >
                    {t(`aiChatbotPage.chat.cta.${entry.cta}`)}
                    <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                  </a>
                ) : null}
              </SynaBubble>
              {entry.declined && synaAndorPhotoEnabled() ? (
                <SynaBubble photo>
                  <figure>
                    <img
                      src={ANDOR_PHOTO}
                      alt={t("aiChatbotPage.chat.andorAlt")}
                      width={480}
                      height={853}
                      loading="lazy"
                      onLoad={scrollToEnd}
                      className="block h-auto w-40 rounded-xl sm:w-44"
                    />
                    <figcaption className="w-40 px-1.5 pt-1.5 pb-0.5 text-sm leading-5 text-white/80 sm:w-44">
                      {t("aiChatbotPage.chat.andorCaption")}
                    </figcaption>
                  </figure>
                </SynaBubble>
              ) : null}
            </Fragment>
          );
        })}

        {pending ? <SynaTyping label={t("aiChatbotPage.chat.typing")} /> : null}

        {problem ? (
          <SynaBubble first>
            <p>{t(`aiChatbotPage.chat.problem.${problem}`)}</p>
            {problem === "failed" || problem === "busy" ? (
              <a
                href={localizePath("/contact", lang)}
                className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-(--color-secondary-warm) transition-colors hover:text-(--accent)"
              >
                {t("aiChatbotPage.chat.cta.contact")}
                <ArrowRightIcon className="size-3.5" aria-hidden="true" />
              </a>
            ) : null}
          </SynaBubble>
        ) : full && !pending ? (
          <SynaBubble first>
            <p>{t("aiChatbotPage.chat.problem.tooLong")}</p>
          </SynaBubble>
        ) : null}

        {entries.length === 0 && Array.isArray(suggestions) ? (
          <ul
            className="flex flex-wrap gap-2 pt-1 sm:pl-9.5"
            aria-label={t("aiChatbotPage.chat.suggestionsLabel")}
          >
            {suggestions
              .filter((item): item is string => typeof item === "string")
              .map((suggestion) => (
                <li key={suggestion}>
                  <button
                    type="button"
                    onClick={() => void send(suggestion)}
                    className="rounded-full border border-(--accent)/40 bg-(--accent)/10 px-3 py-1.5 text-left text-sm text-white/90 transition-colors hover:border-(--accent) hover:bg-(--accent)/20"
                  >
                    {suggestion}
                  </button>
                </li>
              ))}
          </ul>
        ) : null}
      </div>

      <form
        onSubmit={onSubmit}
        className="flex items-end gap-2 border-t border-white/8 bg-white/[0.03] p-3 sm:p-4"
      >
        {full ? (
          <button
            type="button"
            onClick={restart}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-linear-135 from-(--color-secondary-warm) to-(--accent) px-4 py-3 text-sm font-semibold text-[#140814]"
          >
            <RotateCcwIcon className="size-4" aria-hidden="true" />
            {t("aiChatbotPage.chat.restart")}
          </button>
        ) : (
          <>
            <label htmlFor={inputId} className="sr-only">
              {t("aiChatbotPage.chat.inputLabel")}
            </label>
            <textarea
              id={inputId}
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void send(draft);
                }
              }}
              rows={1}
              maxLength={MAX_SYNA_QUESTION}
              placeholder={t("aiChatbotPage.chat.placeholder")}
              className="[field-sizing:content] max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-white/12 bg-white/5 px-4 py-2.5 text-[0.95rem] leading-6 text-white placeholder:text-white/45 focus:border-(--accent)/70 focus:outline-none"
            />
            <button
              type="submit"
              disabled={pending || !draft.trim()}
              aria-label={t("aiChatbotPage.chat.send")}
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-linear-135 from-(--color-secondary-warm) to-(--accent) text-[#140814] transition-opacity disabled:opacity-40"
            >
              <SendHorizontalIcon className="size-5" aria-hidden="true" />
            </button>
          </>
        )}
      </form>
      <p className="px-4 pb-3 text-[0.7rem] leading-5 text-white/45 sm:px-5">
        {t("aiChatbotPage.chat.note")}{" "}
        <a href="/adatkezeles" className="underline underline-offset-2 hover:text-white/70">
          {t("aiChatbotPage.chat.privacy")}
        </a>
      </p>
    </section>
  );
}
