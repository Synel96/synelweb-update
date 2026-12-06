import { useId, useState, type FormEvent } from "react";
import { CheckCircle2Icon, SendIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { resolveApiBaseUrl } from "@/src/apiBaseUrl";
import { trackEvent } from "@/src/analytics";
import { fetchWithTimeout } from "@/src/fetchWithTimeout";
import type { SupportedLang } from "@/src/i18n-config";
import { quoteFormHref } from "@/src/quoteForm";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// How the request is labelled in the CRM and the alert e-mail.
const SOURCE_NAME = "Syna chatből";

type Status = "idle" | "sending" | "sent" | "error" | "throttled";
type Errors = Partial<Record<"name" | "email" | "message" | "consent", true>>;

const INPUT_CLASS =
  "w-full rounded-xl border border-white/12 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-(--accent)/70 focus:outline-none";

// A quote request right in Syna's chat: her summary of what the visitor
// needs (editable), plus their name and e-mail. It goes the same way as the
// contact page's quote form, straight to the CRM; Syna (Gemini) never sees
// the contact details.
export function SynaQuoteCard({ brief, lang }: { brief: string; lang: SupportedLang }) {
  const { t } = useTranslation();
  const id = useId();
  const [message, setMessage] = useState(brief);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [company, setCompany] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<Status>("idle");

  if (status === "sent") {
    return (
      <div role="status" className="mt-3 flex items-start gap-2.5 rounded-xl bg-emerald-400/10 p-3">
        <CheckCircle2Icon className="mt-0.5 size-5 shrink-0 text-emerald-300" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-white">{t("quoteForm.sentTitle")}</p>
          <p className="mt-1 text-sm leading-6 text-white/75">{t("quoteForm.sentText")}</p>
        </div>
      </div>
    );
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found: Errors = {};
    if (name.trim().length < 2) found.name = true;
    if (!EMAIL_PATTERN.test(email.trim())) found.email = true;
    if (message.trim().length < 10) found.message = true;
    if (!consent) found.consent = true;
    setErrors(found);
    if (Object.keys(found).length > 0 || status === "sending") return;

    setStatus("sending");
    const report = (result: "success" | "error" | "throttled") =>
      trackEvent("quote_form_submit", { mode: "syna", service: "unsure", result });
    try {
      const response = await fetchWithTimeout(`${resolveApiBaseUrl()}/api/quote-requests/`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          mode: "simple",
          service: "unsure",
          serviceName: SOURCE_NAME,
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
          consent,
          siteLanguage: lang,
          company,
        }),
      });
      if (response.status === 429) {
        report("throttled");
        setStatus("throttled");
        return;
      }
      report(response.ok ? "success" : "error");
      setStatus(response.ok ? "sent" : "error");
    } catch {
      report("error");
      setStatus("error");
    }
  };

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-labelledby={`${id}-title`}
      className="mt-3 space-y-2.5 rounded-xl border border-white/10 bg-black/20 p-3"
    >
      <p id={`${id}-title`} className="text-sm font-semibold text-white">
        {t("aiChatbotPage.chat.quoteCard.title")}
      </p>
      <div>
        <label htmlFor={`${id}-message`} className="mb-1 block text-xs text-white/65">
          {t("aiChatbotPage.chat.quoteCard.message")}
        </label>
        <textarea
          id={`${id}-message`}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          rows={3}
          maxLength={4000}
          aria-invalid={errors.message || undefined}
          className={`${INPUT_CLASS} resize-y leading-6`}
        />
        {errors.message ? (
          <p className="mt-1 text-xs text-red-200">{t("quoteForm.errors.message")}</p>
        ) : null}
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className="mb-1 block text-xs text-white/65">
            {t("quoteForm.name")}
          </label>
          <input
            id={`${id}-name`}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            maxLength={120}
            aria-invalid={errors.name || undefined}
            className={INPUT_CLASS}
          />
          {errors.name ? (
            <p className="mt-1 text-xs text-red-200">{t("quoteForm.errors.name")}</p>
          ) : null}
        </div>
        <div>
          <label htmlFor={`${id}-email`} className="mb-1 block text-xs text-white/65">
            {t("quoteForm.email")}
          </label>
          <input
            id={`${id}-email`}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            maxLength={254}
            aria-invalid={errors.email || undefined}
            className={INPUT_CLASS}
          />
          {errors.email ? (
            <p className="mt-1 text-xs text-red-200">{t("quoteForm.errors.email")}</p>
          ) : null}
        </div>
      </div>
      {/* Hidden from people: only bots fill it in. */}
      <input
        type="text"
        name="company"
        value={company}
        onChange={(event) => setCompany(event.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />
      <label className="flex items-start gap-2 text-xs leading-5 text-white/70">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          aria-invalid={errors.consent || undefined}
          className="mt-0.5 size-4 shrink-0 accent-(--accent)"
        />
        <span>
          {t("quoteForm.consentBefore")}{" "}
          <a href="/adatkezeles" className="underline underline-offset-2 hover:text-white">
            {t("quoteForm.consentLink")}
          </a>
          {t("quoteForm.consentAfter")}
        </span>
      </label>
      {errors.consent ? (
        <p className="text-xs text-red-200">{t("quoteForm.errors.consent")}</p>
      ) : null}
      {status === "error" || status === "throttled" ? (
        <p role="alert" className="text-xs text-red-200">
          {t(`aiChatbotPage.chat.quoteCard.${status}`)}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="submit"
          disabled={status === "sending"}
          className="inline-flex items-center gap-2 rounded-full bg-linear-135 from-(--color-secondary-warm) to-(--accent) px-4 py-2 text-sm font-semibold text-[#140814] disabled:opacity-60"
        >
          <SendIcon className="size-4" aria-hidden="true" />
          {status === "sending" ? t("quoteForm.sending") : t("aiChatbotPage.chat.quoteCard.send")}
        </button>
        <a
          href={quoteFormHref(lang)}
          className="text-xs font-semibold text-white/60 underline-offset-2 hover:text-white hover:underline"
        >
          {t("aiChatbotPage.chat.quoteCard.fullForm")}
        </a>
      </div>
    </form>
  );
}
