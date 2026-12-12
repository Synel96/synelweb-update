import { useEffect, useState } from "react";
import {
  ArrowRightIcon,
  ChevronDownIcon,
  CodeIcon,
  GaugeIcon,
  LanguagesIcon,
  LayoutDashboardIcon,
  PaletteIcon,
  ScaleIcon,
  SearchIcon,
  SmartphoneIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePageContext } from "vike-react/usePageContext";
import { BundleOffer } from "@/components/BundleOffer";
import { ConversionCtaButton } from "@/components/ConversionCtaButton";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/components/site";
import { trackEvent } from "@/src/analytics";
import { useHufFormatter } from "@/src/currency";
import { DEFAULT_LANG, type SupportedLang } from "@/src/i18n-config";
import { localizePath } from "@/src/localizedRoutes";
import { MAINTENANCE_STARTING_PRICE_HUF } from "@/src/pricing";
import { quoteFormHref } from "@/src/quoteForm";
import {
  getServiceCards,
  type AppLang,
  type ServiceCard,
} from "@/src/services/serviceCardsService";
import { buildFaqJsonLd, buildServiceJsonLd } from "@/src/structuredData";

const WHY_ITEMS: Array<{ key: string; Icon: LucideIcon }> = [
  { key: "fast", Icon: GaugeIcon },
  { key: "found", Icon: SearchIcon },
  { key: "legal", Icon: ScaleIcon },
];

const FEATURES: Array<{ key: string; Icon: LucideIcon }> = [
  { key: "design", Icon: PaletteIcon },
  { key: "mobile", Icon: SmartphoneIcon },
  { key: "seo", Icon: SearchIcon },
  { key: "languages", Icon: LanguagesIcon },
  { key: "admin", Icon: LayoutDashboardIcon },
  { key: "code", Icon: CodeIcon },
];

const STEPS = ["talk", "plan", "build", "launch"] as const;

// The Lighthouse categories synelweb.hu itself scores 100 in (mobile).
const SCORES = ["performance", "accessibility", "bestPractices", "seo"] as const;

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

export default function Page() {
  const { t } = useTranslation();
  const pageContext = usePageContext() as {
    lang?: SupportedLang;
    data?: { services?: ServiceCard[] };
  };
  const lang = pageContext.lang ?? DEFAULT_LANG;
  const [services, setServices] = useState(pageContext.data?.services ?? []);
  const formatHuf = useHufFormatter(lang as AppLang);
  const maintenancePrice = formatHuf(MAINTENANCE_STARTING_PRICE_HUF);
  const quoteHref = quoteFormHref(lang);
  const faq = asFaq(
    t("webDesignPage.faq.items", { returnObjects: true, maintenance: maintenancePrice })
  );
  const serviceJsonLd = buildServiceJsonLd({
    url: new URL(localizePath("/web-design", lang), SITE_URL).toString(),
    name: t("webDesignPage.title"),
    description: t("webDesignPage.intro"),
    serviceType: "Website design and development",
    // The packages carry their own prices on the services page.
    offers: [],
  });

  // The prerendered prices can be stale or empty (the backend may have been
  // cold-starting during the build): refresh them in the visitor's browser.
  useEffect(() => {
    let isMounted = true;
    getServiceCards(lang as AppLang)
      .then(
        (fresh) =>
          isMounted && setServices(fresh.filter((service) => service.category === "website"))
      )
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [lang]);

  return (
    <>
      <JsonLd data={serviceJsonLd} />
      <JsonLd data={buildFaqJsonLd(faq)} />
      <section className="mx-auto w-full max-w-6xl px-6 pt-36 pb-12 text-center sm:pt-40 sm:pb-16">
        <p className="fancy-eyebrow text-xs font-semibold tracking-[0.2em] text-(--accent) uppercase">
          {t("webDesignPage.label")}
        </p>
        <h1 className="mx-auto mt-4 max-w-3xl text-[min(2.25rem,7.5vw)] font-semibold tracking-tight text-balance break-words hyphens-auto text-white sm:text-5xl">
          {t("webDesignPage.title")}
        </h1>
        <p className="mx-auto mt-6 max-w-3xl text-left text-base leading-8 text-white/78 sm:text-center sm:text-lg">
          {t("webDesignPage.intro")}
        </p>
        <p className="mx-auto mt-4 max-w-3xl text-left text-base leading-8 font-semibold text-white sm:text-center sm:text-lg">
          {t("webDesignPage.introStrong")}
        </p>
        <div className="mt-8 flex justify-center">
          <ConversionCtaButton
            href={quoteHref}
            onClick={() => trackEvent("quote_cta_click", { location: "web_design_hero" })}
          >
            {t("webDesignPage.cta")}
          </ConversionCtaButton>
        </div>
        <div className="mx-auto mt-10 max-w-3xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-white/60 uppercase">
            {t("webDesignPage.scores.label")}
          </p>
          <ul className="mt-3 flex flex-wrap justify-center gap-2">
            {SCORES.map((key) => (
              <li
                key={key}
                className="fancy-chip rounded-full px-3.5 py-1.5 text-sm font-medium text-white/88"
              >
                {t(`webDesignPage.scores.${key}`)}{" "}
                <span className="font-semibold text-emerald-300">100</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <SectionHeading
          label={t("webDesignPage.why.label")}
          title={t("webDesignPage.why.title")}
          warm
        />
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {WHY_ITEMS.map(({ key, Icon }) => (
            <li key={key} className="fancy-card rounded-2xl p-5 sm:p-6">
              <span className="fancy-tile flex size-11 items-center justify-center rounded-xl">
                <Icon className="size-5 text-(--accent)" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-lg font-semibold tracking-tight text-white">
                {t(`webDesignPage.why.items.${key}.title`)}
              </h3>
              <p className="mt-2 text-sm leading-7 text-white/78 sm:text-base">
                {t(`webDesignPage.why.items.${key}.text`)}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <SectionHeading
          label={t("webDesignPage.features.label")}
          title={t("webDesignPage.features.title")}
        />
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ key, Icon }) => (
            <li key={key} className="fancy-card rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <Icon className="size-5 shrink-0 text-(--accent)" aria-hidden="true" />
                <h3 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                  {t(`webDesignPage.features.items.${key}.title`)}
                </h3>
              </div>
              <p className="mt-2 text-sm leading-7 text-white/78">
                {t(`webDesignPage.features.items.${key}.text`)}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <SectionHeading
          label={t("webDesignPage.process.label")}
          title={t("webDesignPage.process.title")}
          warm
        />
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((key, index) => (
            <li key={key} className="fancy-card rounded-2xl p-5">
              <span className="text-sm font-semibold tracking-[0.2em] text-(--color-secondary-warm)">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-2 text-lg font-semibold tracking-tight text-white">
                {t(`webDesignPage.process.items.${key}.title`)}
              </h3>
              <p className="mt-2 text-sm leading-7 text-white/78">
                {t(`webDesignPage.process.items.${key}.text`)}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {services.length > 0 ? (
        <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
          <SectionHeading
            label={t("webDesignPage.pricing.label")}
            title={t("webDesignPage.pricing.title")}
          />
          <p className="mx-auto mt-4 max-w-3xl text-left text-base leading-7 text-white/75 sm:text-center">
            {t("webDesignPage.pricing.text")}
          </p>
          <ul className="fancy-card mx-auto mt-8 max-w-3xl divide-y divide-white/10 rounded-3xl px-5 sm:px-8">
            {services.map((service) => (
              <li
                key={service.id}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-4"
              >
                <span className="font-medium text-white">{service.name}</span>
                <span className="text-sm font-semibold text-(--color-secondary-warm)">
                  {service.hasDiscount ? service.discountedPrice : service.regularPrice}
                  {service.monthlyPrice ? (
                    <span className="text-white/70">
                      {" + "}
                      {service.monthlyPrice} {t("webDesignPage.pricing.perMonth")}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
            <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-4">
              <span className="font-medium text-white">
                {t("webDesignPage.pricing.maintenanceLine")}
              </span>
              <span className="text-sm font-semibold text-(--color-secondary-warm)">
                {t("webDesignPage.pricing.maintenancePrice", { price: maintenancePrice })}
              </span>
            </li>
          </ul>
          <BundleOffer lang={lang as AppLang} className="mt-6" />
          <div className="mt-6 text-center">
            <a
              href={localizePath("/services", lang)}
              className="group inline-flex items-center gap-2 text-sm font-semibold tracking-[0.08em] text-(--accent) uppercase transition-colors hover:text-(--primary)"
            >
              {t("webDesignPage.pricing.link")}
              <ArrowRightIcon
                className="size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </a>
          </div>
        </section>
      ) : null}

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <div className="fancy-panel flex flex-col items-start gap-6 rounded-3xl p-6 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold tracking-[0.22em] text-(--color-secondary-warm) uppercase">
              {t("webDesignPage.siteCheck.label")}
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-balance text-white sm:text-3xl">
              {t("webDesignPage.siteCheck.title")}
            </h2>
            <p className="mt-3 text-base leading-7 text-white/75">
              {t("webDesignPage.siteCheck.text")}
            </p>
          </div>
          <a
            href={localizePath("/site-check", lang)}
            className="group inline-flex shrink-0 items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-(--accent) hover:text-(--accent)"
          >
            {t("webDesignPage.siteCheck.button")}
            <ArrowRightIcon
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </a>
        </div>
      </section>

      {faq.length > 0 ? (
        <section className="mx-auto w-full max-w-3xl px-6 pb-16 sm:pb-20" data-reveal>
          <h2 className="text-center text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            {t("webDesignPage.faq.title")}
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
              {t("webDesignPage.final.title")}
            </h2>
            <p className="mt-3 text-base leading-7 text-white/75">
              {t("webDesignPage.final.text")}
            </p>
          </div>
          <ConversionCtaButton
            href={quoteHref}
            onClick={() => trackEvent("quote_cta_click", { location: "web_design_final" })}
          >
            {t("webDesignPage.cta")}
          </ConversionCtaButton>
        </div>
      </section>
    </>
  );
}
