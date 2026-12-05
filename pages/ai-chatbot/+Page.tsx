import {
  BotMessageSquareIcon,
  ChevronDownIcon,
  ClockIcon,
  FileTextIcon,
  InboxIcon,
  LanguagesIcon,
  MessageCircleQuestionIcon,
  ShieldCheckIcon,
  SparklesIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePageContext } from "vike-react/usePageContext";
import { ConversionCtaButton } from "@/components/ConversionCtaButton";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/components/site";
import { SynaChat } from "@/components/SynaChat";
import { trackEvent } from "@/src/analytics";
import { DEFAULT_LANG, type SupportedLang } from "@/src/i18n-config";
import { localizePath } from "@/src/localizedRoutes";
import { quoteFormHref } from "@/src/quoteForm";
import { buildFaqJsonLd, buildServiceJsonLd } from "@/src/structuredData";

const WHY_ITEMS: Array<{ key: string; Icon: LucideIcon }> = [
  { key: "always", Icon: ClockIcon },
  { key: "onTopic", Icon: ShieldCheckIcon },
  { key: "leads", Icon: InboxIcon },
];

const FEATURES: Array<{ key: string; Icon: LucideIcon }> = [
  { key: "knowledge", Icon: FileTextIcon },
  { key: "voice", Icon: SparklesIcon },
  { key: "languages", Icon: LanguagesIcon },
  { key: "guardrails", Icon: ShieldCheckIcon },
  { key: "handover", Icon: MessageCircleQuestionIcon },
  { key: "design", Icon: BotMessageSquareIcon },
];

const asList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

function asFaq(value: unknown): Array<{ q: string; a: string }> {
  return Array.isArray(value)
    ? value.filter(
        (item): item is { q: string; a: string } =>
          typeof item?.q === "string" && typeof item?.a === "string"
      )
    : [];
}

function SectionHeading({ label, title, warm }: { label: string; title: string; warm?: boolean }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p
        className={`text-sm font-semibold tracking-[0.22em] uppercase ${
          warm ? "text-(--color-secondary-warm)" : "text-(--accent)"
        }`}
      >
        {label}
      </p>
      <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance text-white sm:text-4xl">
        {title}
      </h2>
    </div>
  );
}

// The AI chatbot service: what a custom chatbot does for a business, and
// Syna, SynelWeb's own assistant, to try it out live.
export default function Page() {
  const { t } = useTranslation();
  const pageContext = usePageContext() as { lang?: SupportedLang };
  const lang = pageContext.lang ?? DEFAULT_LANG;
  const quoteHref = quoteFormHref(lang);
  const faq = asFaq(t("aiChatbotPage.faq.items", { returnObjects: true }));
  const demoPoints = asList(t("aiChatbotPage.demo.points", { returnObjects: true }));
  const serviceJsonLd = buildServiceJsonLd({
    url: new URL(localizePath("/ai-chatbot", lang), SITE_URL).toString(),
    name: t("aiChatbotPage.title"),
    description: t("aiChatbotPage.intro"),
    serviceType: "AI chatbot development",
    // Quoted per business.
    offers: [],
  });

  return (
    <>
      <JsonLd data={serviceJsonLd} />
      <JsonLd data={buildFaqJsonLd(faq)} />
      <section className="mx-auto w-full max-w-6xl px-6 pt-36 pb-12 text-center sm:pt-40 sm:pb-16">
        <p className="fancy-eyebrow text-xs font-semibold tracking-[0.2em] text-(--accent) uppercase">
          {t("aiChatbotPage.label")}
        </p>
        <h1 className="mx-auto mt-4 max-w-3xl text-[min(2.25rem,8vw)] font-semibold tracking-tight text-balance break-words hyphens-auto text-white sm:text-5xl">
          {t("aiChatbotPage.title")}
        </h1>
        <p className="mx-auto mt-6 max-w-3xl text-left text-base leading-8 text-white/78 sm:text-center sm:text-lg">
          {t("aiChatbotPage.intro")}
        </p>
        <p className="mx-auto mt-4 max-w-3xl text-left text-base leading-8 font-semibold text-white sm:text-center sm:text-lg">
          {t("aiChatbotPage.introStrong")}
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <ConversionCtaButton
            href={quoteHref}
            onClick={() => trackEvent("quote_cta_click", { location: "ai_chatbot_hero" })}
          >
            {t("aiChatbotPage.cta")}
          </ConversionCtaButton>
          <a
            href="#syna"
            className="text-sm font-semibold text-(--accent) transition-colors hover:text-(--primary)"
          >
            {t("aiChatbotPage.tryCta")} ↓
          </a>
        </div>
      </section>

      <section
        id="syna"
        className="mx-auto w-full max-w-6xl scroll-mt-24 px-5 pb-16 sm:px-6 sm:pb-20"
      >
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-center">
          <div>
            <p className="text-sm font-semibold tracking-[0.22em] text-(--color-secondary-warm) uppercase">
              {t("aiChatbotPage.demo.label")}
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance text-white sm:text-4xl">
              {t("aiChatbotPage.demo.title")}
            </h2>
            <p className="mt-4 text-base leading-7 text-white/78">{t("aiChatbotPage.demo.text")}</p>
            <ul className="mt-5 space-y-3">
              {demoPoints.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-3 text-sm leading-7 text-white/85 sm:text-base"
                >
                  <SparklesIcon
                    className="mt-1.5 size-4 shrink-0 text-(--accent)"
                    aria-hidden="true"
                  />
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <SynaChat lang={lang} />
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <SectionHeading
          label={t("aiChatbotPage.why.label")}
          title={t("aiChatbotPage.why.title")}
          warm
        />
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {WHY_ITEMS.map(({ key, Icon }) => (
            <li key={key} className="fancy-card rounded-2xl p-5 sm:p-6">
              <span className="fancy-tile flex size-11 items-center justify-center rounded-xl">
                <Icon className="size-5 text-(--accent)" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-lg font-semibold tracking-tight text-white">
                {t(`aiChatbotPage.why.items.${key}.title`)}
              </h3>
              <p className="mt-2 text-sm leading-7 text-white/78 sm:text-base">
                {t(`aiChatbotPage.why.items.${key}.text`)}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <SectionHeading
          label={t("aiChatbotPage.features.label")}
          title={t("aiChatbotPage.features.title")}
        />
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ key, Icon }) => (
            <li key={key} className="fancy-card rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <Icon className="size-5 shrink-0 text-(--accent)" aria-hidden="true" />
                <h3 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                  {t(`aiChatbotPage.features.items.${key}.title`)}
                </h3>
              </div>
              <p className="mt-2 text-sm leading-7 text-white/78">
                {t(`aiChatbotPage.features.items.${key}.text`)}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <SectionHeading
          label={t("aiChatbotPage.pricing.label")}
          title={t("aiChatbotPage.pricing.title")}
        />
        <p className="mx-auto mt-4 max-w-3xl text-left text-base leading-7 text-white/78 sm:text-center">
          {t("aiChatbotPage.pricing.text")}
        </p>
      </section>

      {faq.length > 0 ? (
        <section className="mx-auto w-full max-w-3xl px-6 pb-16 sm:pb-20" data-reveal>
          <h2 className="text-center text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            {t("aiChatbotPage.faq.title")}
          </h2>
          <div className="mt-8 space-y-3">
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

      <section className="mx-auto w-full max-w-6xl px-6 pb-20 sm:pb-24">
        <div className="fancy-card flex flex-col items-start gap-6 rounded-3xl p-6 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight text-balance text-white sm:text-3xl">
              {t("aiChatbotPage.final.title")}
            </h2>
            <p className="mt-3 text-base leading-7 text-white/75">
              {t("aiChatbotPage.final.text")}
            </p>
          </div>
          <ConversionCtaButton
            href={quoteHref}
            onClick={() => trackEvent("quote_cta_click", { location: "ai_chatbot_final" })}
          >
            {t("aiChatbotPage.cta")}
          </ConversionCtaButton>
        </div>
      </section>
    </>
  );
}
