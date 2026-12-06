import { useEffect, useRef, useState } from "react";
import { usePageContext } from "vike-react/usePageContext";
import { useTranslation } from "react-i18next";
import {
  ArrowRightIcon,
  CheckIcon,
  ChartNoAxesColumnIcon,
  DatabaseIcon,
  GlobeIcon,
  ImageIcon,
  KeyRoundIcon,
  MailIcon,
  MapPinIcon,
  PenLineIcon,
  RefreshCwIcon,
  RocketIcon,
  ShieldCheckIcon,
  StoreIcon,
  TrendingUpIcon,
  TriangleIcon,
} from "lucide-react";
import { ServiceCard } from "@/components/ServiceCard";
import { ServiceCardSkeleton } from "@/components/ServiceCardSkeleton";
import { localizePath, resolveCurrentLang } from "@/src/localizedRoutes";
import { useHufFormatter } from "@/src/currency";
import { MAINTENANCE_STARTING_PRICE_HUF } from "@/src/pricing";
import { useAdsServiceCard, withAdsService } from "@/src/hooks/use-ads-service";
import { useCertificates } from "@/src/hooks/use-certificates";
import type { Certificate, CertificateCategory } from "@/src/services/certificatesService";
import {
  getServiceCards,
  SERVICE_CATEGORIES,
  type AppLang,
  type ServiceCard as ServiceCardItem,
} from "@/src/services/serviceCardsService";
import { BundleOffer } from "@/components/BundleOffer";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/components/site";
import { buildServiceCatalogJsonLd } from "@/src/structuredData";

// Points the visitor of a language to its regional landing page.
const REGIONAL_TEASERS: Partial<Record<AppLang, { href: string; label: string; text: string }>> = {
  hu: {
    href: "/sopron",
    label: "Sopron és környéke – helyi kedvezménnyel",
    text: "Sopron és környéke vállalkozásainak kedvezményes árazással dolgozom, és személyesen is egyeztetünk. Nézd meg, mit kapsz helyben.",
  },
  de: {
    href: "/austria",
    label: "Burgenland & Wien",
    text: "Webdesign für Unternehmen im Burgenland und in Wien: persönliche Termine, Impressum & DSGVO sauber umgesetzt, Preise in Euro.",
  },
};

const SERVICES_BADGES = [
  { key: "googleBusiness", Icon: StoreIcon },
  { key: "trendsResearch", Icon: TrendingUpIcon },
  { key: "cookieFreeAnalytics", Icon: ChartNoAxesColumnIcon },
] as const;

// How I work, for every service: integrations only into my own systems,
// a rebuild instead of fixing someone else's site, access details from you.
const TERMS = [
  { key: "ownStack", Icon: ShieldCheckIcon },
  { key: "rewrite", Icon: RefreshCwIcon },
  { key: "access", Icon: KeyRoundIcon },
] as const;

const MAINTENANCE_ITEMS = [
  { key: "hosting", Icon: GlobeIcon },
  { key: "email", Icon: MailIcon },
  { key: "googleBusiness", Icon: StoreIcon },
  { key: "content", Icon: PenLineIcon },
  { key: "vercel", Icon: TriangleIcon },
  { key: "flyio", Icon: RocketIcon },
  { key: "neon", Icon: DatabaseIcon },
  { key: "cloudinary", Icon: ImageIcon },
] as const;

type Data = {
  certificates?: Certificate[];
  cards: ServiceCardItem[];
  fetchError: boolean;
  contactHref: string;
};

function toAppLang(language: string): AppLang {
  const normalized = language.toLowerCase();
  if (normalized.startsWith("hu")) return "hu";
  if (normalized.startsWith("de")) return "de";
  return "en";
}

const categoryAnchor = (category: string) => `szolgaltatas-${category}`;

// Service block -> certificate fields shown as proof on its cards.
const SERVICE_CERTIFICATE_FIELDS: Partial<Record<string, CertificateCategory[]>> = {
  marketing: ["marketing"],
};

export default function Page() {
  const pageContext = usePageContext() as { data?: Data; lang?: "en" | "hu" | "de" };
  const initialCards = pageContext.data?.cards ?? [];
  const initialFetchError = pageContext.data?.fetchError ?? true;
  const contactHref = pageContext.data?.contactHref ?? "/contact";
  const { t } = useTranslation();
  const routeLang = resolveCurrentLang(pageContext.lang);
  const appLang = toAppLang(routeLang);
  const formatHuf = useHufFormatter(appLang);
  const certificates = useCertificates(appLang, pageContext.data?.certificates ?? []);
  // Which certificates back a service category: valid exam certificates of the
  // matching field (e.g. Google Ads for ad management).
  const certificationsFor = (category: ServiceCardItem["category"]) => {
    const fields = SERVICE_CERTIFICATE_FIELDS[category] ?? [];
    return certificates
      .filter((c) => c.kind === "exam" && !c.isExpired && fields.includes(c.category))
      .map((c) => ({ title: c.title, url: c.credentialUrl }));
  };
  const maintenanceStartingPrice = formatHuf(MAINTENANCE_STARTING_PRICE_HUF);

  const [cards, setCards] = useState<ServiceCardItem[]>(initialCards);
  const [fetchError, setFetchError] = useState(initialFetchError);
  const [isLoading, setIsLoading] = useState(initialCards.length === 0 && !initialFetchError);

  useEffect(() => {
    setCards(initialCards);
    setFetchError(initialFetchError);
    setIsLoading(initialCards.length === 0 && !initialFetchError);
  }, [initialCards, initialFetchError]);

  const cardsRef = useRef(cards);
  useEffect(() => {
    cardsRef.current = cards;
  }, [cards]);

  useEffect(() => {
    let isMounted = true;

    async function refreshCards() {
      try {
        const latestCards = await getServiceCards(appLang);
        if (!isMounted) return;

        setCards(latestCards);
        setFetchError(false);
      } catch {
        if (!isMounted) return;
        // Keep showing the already-loaded (e.g. prerendered) cards instead
        // of blanking the page; only surface the error when there's
        // nothing to fall back to.
        if (cardsRef.current.length === 0) {
          setFetchError(true);
        }
      } finally {
        if (!isMounted) return;
        setIsLoading(false);
      }
    }

    refreshCards();

    return () => {
      isMounted = false;
    };
  }, [routeLang]);

  // One block per category that has services, in SERVICE_CATEGORIES order;
  // a single block gets no heading or jump links.
  const crmChips = (() => {
    const value = t("servicesPage.crmBlock.chips", { returnObjects: true });
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
  })();
  const adsCard = useAdsServiceCard(appLang);
  const allCards = withAdsService(cards, adsCard);
  const groups = SERVICE_CATEGORIES.map((category) => ({
    category,
    items: allCards.filter((card) => card.category === category),
  })).filter((group) => group.items.length > 0);
  const catalogJsonLd = buildServiceCatalogJsonLd({
    url: new URL(localizePath("/services", appLang), SITE_URL).toString(),
    name: t("pageH1.services"),
    services: allCards.map((card) => ({
      name: card.name,
      price: card.offer?.price,
      currency: card.offer?.currency,
    })),
  });

  return (
    <>
      <JsonLd data={catalogJsonLd} />
      <header className="mx-auto w-full max-w-6xl px-6 pt-36 pb-16 sm:pt-40 sm:pb-14">
        <div className="mx-auto max-w-3xl text-center">
          <hgroup>
            <h1 className="text-xs font-semibold tracking-[0.18em] text-(--accent) uppercase">
              {t("pageH1.services")}
            </h1>
            <p className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              {t("homeFlow.services.title")}
            </p>
          </hgroup>
          <p className="mt-4 text-left text-base leading-8 text-white/80 sm:text-lg">
            {t("homeFlow.services.text")}
          </p>

          <div className="fancy-panel mt-6 rounded-2xl p-5 backdrop-blur-sm sm:p-6">
            <p className="text-xs font-semibold tracking-[0.16em] text-(--accent) uppercase">
              {t("servicesPage.seoNote.label")}
            </p>
            <p className="mt-2 text-left text-sm leading-7 text-white/85 sm:text-base">
              {t("servicesPage.seoNote.text")}
            </p>
          </div>

          {REGIONAL_TEASERS[appLang] ? (
            <a
              href={localizePath(REGIONAL_TEASERS[appLang].href, appLang)}
              className="fancy-panel group mt-6 flex items-center gap-4 rounded-2xl p-5 text-left backdrop-blur-sm transition-colors hover:border-(--accent)/50 sm:p-6"
            >
              <MapPinIcon
                className="size-6 shrink-0 text-(--color-secondary-warm)"
                aria-hidden="true"
              />
              <span className="flex-1">
                <span className="block text-xs font-semibold tracking-[0.16em] text-(--color-secondary-warm) uppercase">
                  {REGIONAL_TEASERS[appLang].label}
                </span>
                <span className="mt-2 block text-sm leading-7 text-white/85 sm:text-base">
                  {REGIONAL_TEASERS[appLang].text}
                </span>
              </span>
              <ArrowRightIcon
                className="size-5 shrink-0 text-(--accent) transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </a>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {SERVICES_BADGES.map(({ key, Icon }) => (
              <span
                key={key}
                className="fancy-chip inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold tracking-[0.1em] text-white/85 uppercase"
              >
                <Icon className="size-3.5 text-(--accent)" aria-hidden="true" />
                {t(`servicesPage.badges.${key}`)}
              </span>
            ))}
          </div>
        </div>
      </header>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20">
        {isLoading ? (
          <div
            className="no-scrollbar -mx-6 flex snap-x snap-mandatory scroll-px-6 items-start gap-6 overflow-x-auto scroll-smooth px-6 pb-2 lg:mx-0 lg:grid lg:grid-cols-2 lg:overflow-visible lg:px-0 lg:pb-0"
            data-reveal
          >
            {Array.from({ length: 2 }, (_, index) => (
              <div
                key={`service-skeleton-${index}`}
                className="w-[85%] shrink-0 snap-start sm:w-[60%] lg:w-auto lg:shrink"
              >
                <ServiceCardSkeleton />
              </div>
            ))}
          </div>
        ) : fetchError || cards.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 bg-white/3 p-8 text-center">
            <p className="text-base text-white/86">
              {fetchError ? t("servicesPage.fetchError") : t("servicesPage.emptyState")}
            </p>
          </div>
        ) : (
          <div className="space-y-14 sm:space-y-16">
            {groups.length > 1 ? (
              <nav
                aria-label={t("servicesPage.categoryNav")}
                className="flex flex-wrap justify-center gap-2"
              >
                {groups.map(({ category }) => (
                  <a
                    key={category}
                    href={`#${categoryAnchor(category)}`}
                    className="fancy-chip rounded-full px-4 py-2 text-xs font-semibold tracking-[0.1em] text-white/85 uppercase"
                  >
                    {t(`servicesPage.categories.${category}.label`)}
                  </a>
                ))}
              </nav>
            ) : null}

            {groups.map(({ category, items }) => (
              <section
                key={category}
                id={categoryAnchor(category)}
                aria-labelledby={`${categoryAnchor(category)}-title`}
                className="scroll-mt-28"
              >
                {groups.length > 1 ? (
                  <header className="mb-6 text-center sm:mb-8">
                    <p className="fancy-eyebrow text-xs font-semibold tracking-[0.18em] text-(--accent) uppercase">
                      {t(`servicesPage.categories.${category}.label`)}
                    </p>
                    <h2
                      id={`${categoryAnchor(category)}-title`}
                      className="mt-3 text-2xl font-semibold tracking-tight text-balance text-white sm:text-3xl"
                    >
                      {t(`servicesPage.categories.${category}.title`)}
                    </h2>
                    <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-pretty text-white/72 sm:text-base">
                      {t(`servicesPage.categories.${category}.text`)}
                    </p>
                  </header>
                ) : null}

                <div
                  className="no-scrollbar -mx-6 flex snap-x snap-mandatory scroll-px-6 items-start gap-6 overflow-x-auto scroll-smooth px-6 pb-2 lg:mx-0 lg:grid lg:grid-cols-2 lg:overflow-visible lg:px-0 lg:pb-0"
                  data-reveal
                >
                  {items.map((card) => (
                    <div
                      key={card.id}
                      className={`shrink-0 snap-start lg:w-auto lg:shrink ${
                        items.length === 1
                          ? "w-full lg:col-span-2 lg:mx-auto lg:max-w-2xl"
                          : "w-[85%] sm:w-[60%]"
                      }`}
                    >
                      <ServiceCard
                        serviceName={card.name}
                        description={card.description}
                        regularPrice={card.regularPrice}
                        discountedPrice={card.discountedPrice}
                        hasDiscount={card.hasDiscount}
                        discountLabel={t("servicesPage.discountBadge")}
                        monthlyPrice={card.monthlyPrice}
                        setupFeeLabel={t(
                          card.category === "marketing"
                            ? "servicesPage.adsSetupFeeLabel"
                            : "servicesPage.setupFeeLabel"
                        )}
                        customMonthlyText={
                          card.category === "marketing" && !card.monthlyPrice
                            ? t("servicesPage.customMonthly")
                            : ""
                        }
                        monthlyFeeLabel={t("servicesPage.monthlyFeeLabel")}
                        perMonth={(price) => t("servicesPage.perMonth", { price })}
                        certifications={certificationsFor(card.category)}
                        certifiedLabel={t("servicesPage.certifiedWith")}
                        expandLabel={t("servicesPage.expandDescription")}
                        collapseLabel={t("servicesPage.collapseDescription")}
                        slug={card.slug}
                        images={card.images}
                        contactBaseHref={contactHref}
                        ctaLabel={t("servicesPage.cardCta")}
                        ctaAriaLabel={t("servicesPage.cardCtaAria")}
                      />
                    </div>
                  ))}
                </div>

                {category === "marketing" ? <BundleOffer lang={appLang} className="mt-8" /> : null}
                {category === "marketing" ? (
                  <div className="mt-6 text-center">
                    <a
                      href={localizePath("/google-ads", routeLang)}
                      className="group inline-flex items-center gap-2 text-sm font-semibold tracking-[0.08em] text-(--accent) uppercase transition-colors hover:text-(--primary)"
                    >
                      {t("adsPage.hubLink")}
                      <ArrowRightIcon
                        className="size-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </a>
                  </div>
                ) : null}
              </section>
            ))}
          </div>
        )}

        <p className="mt-10 text-center text-sm leading-7 text-white/70">
          {t("servicesPage.projectsLink.text")}{" "}
          <a
            href={localizePath("/projects", routeLang)}
            className="font-semibold text-(--accent) transition-colors hover:text-(--primary)"
          >
            {t("servicesPage.projectsLink.cta")}
          </a>
        </p>
        <p className="mt-2 text-center text-sm leading-7 text-white/70">
          {t("servicesPage.siteCheckLink.text")}{" "}
          <a
            href={localizePath("/site-check", routeLang)}
            className="font-semibold text-(--accent) transition-colors hover:text-(--primary)"
          >
            {t("servicesPage.siteCheckLink.cta")}
          </a>
        </p>
      </section>

      <section
        className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20"
        aria-labelledby="crm-block-title"
        data-reveal
      >
        <a
          href={localizePath("/crm", routeLang)}
          className="fancy-panel group block rounded-3xl p-6 transition-colors hover:border-(--accent)/50 sm:p-10"
        >
          <p className="fancy-eyebrow text-xs font-semibold tracking-[0.18em] text-(--accent) uppercase">
            {t("servicesPage.crmBlock.label")}
          </p>
          <h2
            id="crm-block-title"
            className="mt-3 text-2xl font-semibold tracking-tight text-balance text-white sm:text-3xl"
          >
            {t("servicesPage.crmBlock.title")}
          </h2>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-white/80 sm:text-base">
            {t("servicesPage.crmBlock.text")}
          </p>
          <ul className="mt-6 flex flex-wrap gap-2">
            {crmChips.map((chip) => (
              <li
                key={chip}
                className="fancy-chip inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-white/85"
              >
                <CheckIcon className="size-3.5 text-emerald-300" aria-hidden="true" />
                {chip}
              </li>
            ))}
          </ul>
          <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold tracking-[0.08em] text-(--accent) uppercase transition-colors group-hover:text-(--primary)">
            {t("crmPage.hubLink")}
            <ArrowRightIcon
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </a>
      </section>

      <section
        className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20"
        aria-labelledby="ai-chatbot-block-title"
        data-reveal
      >
        <a
          href={localizePath("/ai-chatbot", routeLang)}
          className="fancy-panel group block rounded-3xl p-6 transition-colors hover:border-(--accent)/50 sm:p-10"
        >
          <p className="fancy-eyebrow text-xs font-semibold tracking-[0.18em] text-(--accent) uppercase">
            {t("aiChatbotPage.label")}
          </p>
          <h2
            id="ai-chatbot-block-title"
            className="mt-3 text-2xl font-semibold tracking-tight text-balance text-white sm:text-3xl"
          >
            {t("aiChatbotPage.title")}
          </h2>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-white/80 sm:text-base">
            {t("aiChatbotPage.hubText")}
          </p>
          <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold tracking-[0.08em] text-(--accent) uppercase transition-colors group-hover:text-(--primary)">
            {t("aiChatbotPage.hubLink")}
            <ArrowRightIcon
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </a>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold tracking-[0.18em] text-(--color-secondary-warm) uppercase">
            {t("servicesPage.maintenance.label")}
          </p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {t("servicesPage.maintenance.title")}
          </h2>
          <p className="mt-4 text-left text-sm leading-7 text-white/78 sm:text-base">
            {t("servicesPage.maintenance.text")}
          </p>
        </div>

        <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {MAINTENANCE_ITEMS.map(({ key, Icon }) => (
            <li key={key} className="fancy-panel flex items-center gap-2.5 rounded-2xl px-4 py-3">
              <Icon className="size-4 shrink-0 text-(--accent)" aria-hidden="true" />
              <span className="min-w-0 flex-1 text-xs font-medium break-words text-white/85 sm:text-sm">
                {t(`servicesPage.maintenance.items.${key}`)}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-6 border-t border-white/10 pt-6">
          <p className="text-base font-semibold text-emerald-300 sm:text-lg">
            {t("servicesPage.maintenance.priceLabel", { price: maintenanceStartingPrice })}
          </p>
          <a
            href={contactHref}
            className="inline-flex items-center text-sm font-semibold tracking-[0.08em] text-(--accent) uppercase transition-colors hover:text-(--primary)"
          >
            {t("servicesPage.maintenance.cta")}
          </a>
        </div>
      </section>

      <section
        className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20"
        aria-labelledby="terms-title"
        data-reveal
      >
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold tracking-[0.18em] text-(--accent) uppercase">
            {t("servicesPage.terms.label")}
          </p>
          <h2
            id="terms-title"
            className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl"
          >
            {t("servicesPage.terms.title")}
          </h2>
        </div>
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {TERMS.map(({ key, Icon }) => (
            <li key={key} className="fancy-card rounded-2xl p-5 sm:p-6">
              <span className="fancy-tile flex size-11 items-center justify-center rounded-xl">
                <Icon className="size-5 text-(--accent)" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-lg font-semibold tracking-tight text-white">
                {t(`servicesPage.terms.items.${key}.title`)}
              </h3>
              <p className="mt-2 text-sm leading-7 text-white/78 sm:text-base">
                {t(`servicesPage.terms.items.${key}.text`)}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
