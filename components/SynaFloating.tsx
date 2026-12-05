import { lazy, Suspense, useEffect, useState } from "react";
import { SparklesIcon, XIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePageContext } from "vike-react/usePageContext";
import { trackEvent } from "@/src/analytics";
import { DEFAULT_LANG, type SupportedLang } from "@/src/i18n-config";
import { resolveLanguageAndLogicalPath } from "@/src/localizedRoutes";
import { SynaTyping } from "./Syna";

// Loaded only when someone opens the chat: most visitors never do.
const SynaChat = lazy(() => import("./SynaChat").then((module) => ({ default: module.SynaChat })));

// The chatbot page has Syna on the page itself.
const HIDDEN_ON_LOGICAL_PATHS = new Set(["/ai-chatbot"]);

// Syna on every page, as a floating button like the booking one: bottom left
// on phones (the booking button is on the right there), bottom right on wide
// screens. It opens her chat: a full-screen sheet on phones, a panel above the
// button on wide screens. The conversation stays while the visitor moves
// between pages (the layout keeps this mounted) and when the chat is closed.
export function SynaFloating() {
  const { t } = useTranslation();
  const pageContext = usePageContext() as { urlPathname: string; lang?: SupportedLang };
  const lang = pageContext.lang ?? DEFAULT_LANG;
  const { logicalPath } = resolveLanguageAndLogicalPath(pageContext.urlPathname);
  const [open, setOpen] = useState(false);
  // Mounted on first open, then kept: closing must not wipe the conversation.
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (HIDDEN_ON_LOGICAL_PATHS.has(logicalPath)) return null;

  const toggle = () => {
    if (!open) trackEvent("syna_open", { page: logicalPath });
    setStarted(true);
    setOpen((current) => !current);
  };

  return (
    <>
      {started ? (
        <div
          role="dialog"
          aria-modal="false"
          aria-label={t("aiChatbotPage.chat.open")}
          hidden={!open}
          className="syna-in fixed inset-0 z-60 overflow-hidden border-white/12 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8)] sm:inset-auto sm:right-6 sm:bottom-24 sm:h-[min(40rem,calc(100svh-8rem))] sm:w-[25rem] sm:rounded-3xl sm:border"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          <Suspense
            fallback={
              <div className="flex h-full items-center bg-[#120a16]/95 p-4">
                <SynaTyping />
              </div>
            }
          >
            <SynaChat lang={lang} fill autoFocus={open} onClose={() => setOpen(false)} />
          </Suspense>
        </div>
      ) : null}

      <div
        className={`fixed bottom-0 left-0 z-40 px-4 sm:right-6 sm:left-auto sm:px-0 ${
          open ? "hidden sm:block" : ""
        }`}
        style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
      >
        <div className="relative">
          {!open ? (
            <span
              className="sticky-cta-pulse absolute inset-0 rounded-full bg-(--accent)"
              aria-hidden="true"
            />
          ) : null}
          <button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            aria-label={open ? t("aiChatbotPage.chat.close") : t("aiChatbotPage.chat.open")}
            className="relative z-10 flex size-14 items-center justify-center rounded-full border border-white/25 bg-linear-135 from-(--color-secondary-warm) via-(--accent) to-violet-500 text-[#140814] shadow-[0_18px_44px_-14px_rgb(255_0_127/0.6)] transition-transform duration-200 hover:-translate-y-0.5 active:scale-95"
          >
            {open ? (
              <XIcon className="size-6" aria-hidden="true" />
            ) : (
              <SparklesIcon className="size-6" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </>
  );
}
