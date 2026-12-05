import {
  BarChart3Icon,
  BuildingIcon,
  CheckIcon,
  ChevronDownIcon,
  FileSignatureIcon,
  FileTextIcon,
  HandshakeIcon,
  InboxIcon,
  LayersIcon,
  ListTodoIcon,
  SmartphoneIcon,
  StoreIcon,
  UsersIcon,
  UtensilsIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePageContext } from "vike-react/usePageContext";
import { ConversionCtaButton } from "@/components/ConversionCtaButton";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/components/site";
import { trackEvent } from "@/src/analytics";
import { DEFAULT_LANG, type SupportedLang } from "@/src/i18n-config";
import { localizePath } from "@/src/localizedRoutes";
import { quoteFormHref } from "@/src/quoteForm";
import { buildFaqJsonLd, buildServiceJsonLd } from "@/src/structuredData";

const WHY_ITEMS: Array<{ key: string; Icon: LucideIcon }> = [
  { key: "leads", Icon: InboxIcon },
  { key: "onePlace", Icon: LayersIcon },
  { key: "mobile", Icon: SmartphoneIcon },
];

const FEATURES: Array<{ key: string; Icon: LucideIcon }> = [
  { key: "contacts", Icon: UsersIcon },
  { key: "deals", Icon: HandshakeIcon },
  { key: "documents", Icon: FileTextIcon },
  { key: "contracts", Icon: FileSignatureIcon },
  { key: "tasks", Icon: ListTodoIcon },
  { key: "charts", Icon: BarChart3Icon },
];

// Real screens of the Synelweb CRM (with sample data), in device frames.
const SHOWCASE = [
  { key: "deals", src: "/crm/crm-deals.webp", width: 1400, height: 900 },
  { key: "contacts", src: "/crm/crm-contacts.webp", width: 1400, height: 900 },
];

const INDUSTRIES: Array<{ key: string; Icon: LucideIcon }> = [
  { key: "agency", Icon: BuildingIcon },
  { key: "realEstate", Icon: StoreIcon },
  { key: "hospitality", Icon: UtensilsIcon },
];

function asFaq(value: unknown): Array<{ q: string; a: string }> {
  return Array.isArray(value)
    ? value.filter(
        (item): item is { q: string; a: string } =>
          typeof item?.q === "string" && typeof item?.a === "string"
      )
    : [];
}

const asList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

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
  const pageContext = usePageContext() as { lang?: SupportedLang };
  const lang = pageContext.lang ?? DEFAULT_LANG;
  const quoteHref = quoteFormHref(lang);
  const faq = asFaq(t("crmPage.faq.items", { returnObjects: true }));
  const websitePoints = asList(t("crmPage.website.points", { returnObjects: true }));
  const serviceJsonLd = buildServiceJsonLd({
    url: new URL(localizePath("/crm", lang), SITE_URL).toString(),
    name: t("crmPage.title"),
    description: t("crmPage.intro"),
    serviceType: "CRM and content management system (CMS)",
    // Monthly fee, quoted per business.
    offers: [],
  });

  return (
    <>
      <JsonLd data={serviceJsonLd} />
      <JsonLd data={buildFaqJsonLd(faq)} />
      <section className="mx-auto w-full max-w-6xl px-6 pt-36 pb-12 text-center sm:pt-40 sm:pb-16">
        <p className="fancy-eyebrow text-xs font-semibold tracking-[0.2em] text-(--accent) uppercase">
          {t("crmPage.label")}
        </p>
        {/* Mobilon a képernyő szélességéhez igazodik (nagyított betűméretnél is kifér a hosszú
            „középvállalkozásoknak”), végső esetben elválasztással törik. */}
        <h1 className="mx-auto mt-4 max-w-3xl text-[min(2.25rem,7.5vw)] font-semibold tracking-tight text-balance break-words hyphens-auto text-white sm:text-5xl">
          {t("crmPage.title")}
        </h1>
        <p className="mx-auto mt-6 max-w-3xl text-left text-base leading-8 text-white/78 sm:text-center sm:text-lg">
          {t("crmPage.intro")}
        </p>
        <p className="mx-auto mt-4 max-w-3xl text-left text-base leading-8 font-semibold text-white sm:text-center sm:text-lg">
          {t("crmPage.introStrong")}
        </p>
        <div className="mt-8 flex justify-center">
          <ConversionCtaButton
            href={quoteHref}
            onClick={() => trackEvent("quote_cta_click", { location: "crm_hero" })}
          >
            {t("crmPage.cta")}
          </ConversionCtaButton>
        </div>
        <figure className="mx-auto mt-12 max-w-5xl">
          <img
            src="/crm/crm-hero.webp"
            width={1577}
            height={998}
            alt={t("crmPage.gallery.hero")}
            fetchPriority="high"
            decoding="async"
            className="h-auto w-full drop-shadow-[0_30px_60px_rgb(255_0_127/0.18)]"
          />
          <figcaption className="mt-2 text-xs text-white/45">
            {t("crmPage.gallery.note")}
          </figcaption>
        </figure>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <SectionHeading label={t("crmPage.why.label")} title={t("crmPage.why.title")} warm />
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {WHY_ITEMS.map(({ key, Icon }) => (
            <li key={key} className="fancy-card rounded-2xl p-5 sm:p-6">
              <span className="fancy-tile flex size-11 items-center justify-center rounded-xl">
                <Icon className="size-5 text-(--accent)" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-lg font-semibold tracking-tight text-white">
                {t(`crmPage.why.items.${key}.title`)}
              </h3>
              <p className="mt-2 text-sm leading-7 text-white/78 sm:text-base">
                {t(`crmPage.why.items.${key}.text`)}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <SectionHeading label={t("crmPage.features.label")} title={t("crmPage.features.title")} />
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ key, Icon }) => (
            <li key={key} className="fancy-card rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <Icon className="size-5 shrink-0 text-(--accent)" aria-hidden="true" />
                <h3 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                  {t(`crmPage.features.items.${key}.title`)}
                </h3>
              </div>
              <p className="mt-2 text-sm leading-7 text-white/78">
                {t(`crmPage.features.items.${key}.text`)}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <div className="grid gap-10 md:grid-cols-2 md:gap-8">
          {SHOWCASE.map(({ key, src, width, height }) => (
            <figure key={key}>
              <img
                src={src}
                width={width}
                height={height}
                alt={t(`crmPage.gallery.${key}`)}
                loading="lazy"
                decoding="async"
                className="h-auto w-full"
              />
              <figcaption className="mt-3 text-center text-sm leading-6 text-white/70">
                {t(`crmPage.gallery.${key}Caption`)}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <div className="fancy-panel grid items-center gap-8 rounded-3xl p-6 sm:p-10 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <img
            src="/crm/crm-mobile.webp"
            width={930}
            height={965}
            alt={t("crmPage.gallery.mobile")}
            loading="lazy"
            decoding="async"
            className="mx-auto h-auto w-full max-w-sm"
          />
          <div>
            <p className="text-sm font-semibold tracking-[0.22em] text-(--color-secondary-warm) uppercase">
              {t("crmPage.gallery.mobileLabel")}
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-balance text-white sm:text-3xl">
              {t("crmPage.why.items.mobile.title")}
            </h2>
            <p className="mt-4 text-base leading-7 text-white/78">
              {t("crmPage.gallery.mobileText")}
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <div className="fancy-panel rounded-3xl p-6 sm:p-10">
          <p className="text-sm font-semibold tracking-[0.22em] text-(--color-secondary-warm) uppercase">
            {t("crmPage.website.label")}
          </p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-balance text-white sm:text-3xl">
            {t("crmPage.website.title")}
          </h2>
          <p className="mt-4 max-w-3xl text-base leading-7 text-white/78">
            {t("crmPage.website.text")}
          </p>
          <ul className="mt-6 space-y-3">
            {websitePoints.map((point) => (
              <li
                key={point}
                className="flex items-start gap-3 text-sm leading-7 text-white/85 sm:text-base"
              >
                <CheckIcon className="mt-1.5 size-4 shrink-0 text-emerald-300" aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <SectionHeading
          label={t("crmPage.industries.label")}
          title={t("crmPage.industries.title")}
          warm
        />
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {INDUSTRIES.map(({ key, Icon }) => (
            <li key={key} className="fancy-card rounded-2xl p-5 sm:p-6">
              <span className="fancy-tile flex size-11 items-center justify-center rounded-xl">
                <Icon className="size-5 text-(--accent)" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-lg font-semibold tracking-tight text-white">
                {t(`crmPage.industries.items.${key}.title`)}
              </h3>
              <p className="mt-2 text-sm leading-7 text-white/78 sm:text-base">
                {t(`crmPage.industries.items.${key}.text`)}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <SectionHeading label={t("crmPage.pricing.label")} title={t("crmPage.pricing.title")} />
        <p className="mx-auto mt-4 max-w-3xl text-left text-base leading-7 text-white/78 sm:text-center">
          {t("crmPage.pricing.text")}
        </p>
      </section>

      {faq.length > 0 ? (
        <section className="mx-auto w-full max-w-3xl px-6 pb-16 sm:pb-20" data-reveal>
          <h2 className="text-center text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            {t("crmPage.faq.title")}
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
              {t("crmPage.final.title")}
            </h2>
            <p className="mt-3 text-base leading-7 text-white/75">{t("crmPage.final.text")}</p>
          </div>
          <ConversionCtaButton
            href={quoteHref}
            onClick={() => trackEvent("quote_cta_click", { location: "crm_final" })}
          >
            {t("crmPage.cta")}
          </ConversionCtaButton>
        </div>
      </section>
    </>
  );
}
