import { useEffect, useState, type ComponentType } from "react";
import {
  HandshakeIcon,
  LanguagesIcon,
  MailIcon,
  MapPinIcon,
  MapPinnedIcon,
  PhoneIcon,
  RouteIcon,
  ShieldCheckIcon,
  SparklesIcon,
  VideoIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePageContext } from "vike-react/usePageContext";
import { QuoteRequestForm, type QuoteMode } from "@/components/QuoteRequestForm";
import { QUOTE_FORM_ANCHOR } from "@/src/quoteForm";
import { localizePath } from "@/src/localizedRoutes";
import { trackEvent, type ContactMethod } from "@/src/analytics";

const trackContact = (method: ContactMethod, location: string) =>
  trackEvent("contact_click", { method, location });
import { DEFAULT_LANG, type SupportedLang } from "@/src/i18n-config";
import { Button } from "@/components/ui/button";
import { ConversionCtaButton } from "@/components/ConversionCtaButton";

const EMAIL = "info@synelweb.hu";
const PHONE = "+36303645516";
const FACEBOOK_HREF = "https://www.facebook.com/profile.php?id=61586963195763";
const LINKEDIN_HREF = "https://www.linkedin.com/in/szilveszter-nemeth-636689332/";
const TIKTOK_HREF = "https://www.tiktok.com/@synelweb";

// TikTok's note mark (lucide has no brand icons).
function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-1.84-2.48V9.78a5.68 5.68 0 1 0 4.93 5.62V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48z" />
    </svg>
  );
}
const SOPRON_MAP_HREF = "https://www.google.com/maps?q=Sopron&z=14&output=embed";
// A plain link to Google Maps: opens Google's site, embeds nothing here.
const SOPRON_MAPS_LINK = "https://www.google.com/maps?q=Sopron";

const CAPABILITY_BADGES = [
  { key: "location", Icon: MapPinIcon },
  { key: "solo", Icon: HandshakeIcon },
  { key: "enterpriseStack", Icon: ShieldCheckIcon },
  { key: "multilingual", Icon: LanguagesIcon },
  { key: "onlineMeetings", Icon: VideoIcon },
] as const;

function ContactPill({
  icon: Icon,
  title,
  text,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  text: string;
}) {
  return (
    <article className="bento-card rounded-2xl p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-xl bg-white/10 text-(--accent)">
          <Icon className="size-5" />
        </span>
        <div>
          <h3 className="text-base font-semibold text-(--brand-on-surface)">{title}</h3>
          <p className="text-sm text-white/72">{text}</p>
        </div>
      </div>
    </article>
  );
}

// The regional landing page of the visitor's language, if there is one.
const REGIONAL_LINKS: Partial<Record<SupportedLang, { href: string; text: string; link: string }>> =
  {
    hu: {
      href: "/sopron",
      text: "Sopronban vagy a környékén vagy?",
      link: "Weboldal készítés Sopronban, helyi kedvezménnyel",
    },
    de: {
      href: "/austria",
      text: "Aus dem Burgenland oder aus Wien?",
      link: "Webdesign für Burgenland & Wien",
    },
  };

export default function Page() {
  const { t } = useTranslation();
  const pageContext = usePageContext() as { lang?: SupportedLang };
  const lang = pageContext.lang ?? DEFAULT_LANG;
  // The page is prerendered, so the query string (a service card's
  // ?service=, or ?mode=detailed) is only known in the browser.
  const [showMap, setShowMap] = useState(false);
  const [preset, setPreset] = useState<{
    service: string;
    mode: QuoteMode;
    site: string;
  } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setPreset({
      service: params.get("service") ?? "",
      mode: params.get("mode") === "detailed" ? "detailed" : "simple",
      site: (params.get("site") ?? "").slice(0, 300),
    });
  }, []);

  return (
    <div className="text-(--brand-on-surface)">
      <section className="mx-auto w-full max-w-6xl px-6 pt-36 pb-12 sm:pt-40 sm:pb-16 lg:pb-20">
        <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
          <div className="space-y-6 text-center">
            <hgroup className="space-y-6">
              <h1 className="text-sm font-semibold tracking-[0.24em] text-(--accent) uppercase">
                {t("pageH1.contact")}
              </h1>
              <p className="mx-auto max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-6xl">
                {t("contact.heading")}
              </p>
            </hgroup>
            <p className="mx-auto max-w-2xl text-left text-base leading-8 text-white/78 sm:text-lg">
              {t("contact.intro")}
            </p>
            <p className="mx-auto max-w-2xl text-left text-base leading-8 font-semibold text-white sm:text-lg">
              {t("contact.introStrong")}
            </p>

            {REGIONAL_LINKS[lang] ? (
              <p className="text-sm text-white/75">
                {REGIONAL_LINKS[lang].text}{" "}
                <a
                  href={localizePath(REGIONAL_LINKS[lang].href, lang)}
                  className="font-semibold text-(--accent) underline-offset-4 transition-colors hover:text-(--primary) hover:underline"
                >
                  {REGIONAL_LINKS[lang].link} →
                </a>
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-center gap-3">
              {CAPABILITY_BADGES.map(({ key, Icon }) => (
                <span
                  key={key}
                  className="fancy-chip inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold tracking-[0.1em] text-white/85 uppercase"
                >
                  <Icon className="size-3.5 text-(--accent)" aria-hidden="true" />
                  {t(`homeFlow.about.badges.${key}`)}
                </span>
              ))}
            </div>

            <div className="flex flex-col items-center gap-3 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-4">
              <ConversionCtaButton
                href={`tel:${PHONE}`}
                ariaLabel={t("contact.callButton")}
                onClick={() => trackContact("phone", "contact_hero")}
              >
                {t("contact.callButton")}
              </ConversionCtaButton>
              <ConversionCtaButton
                href={`mailto:${EMAIL}`}
                ariaLabel={t("contact.emailButton")}
                onClick={() => trackContact("email", "contact_hero")}
              >
                {t("contact.emailButton")}
              </ConversionCtaButton>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-14 rounded-[1.15rem] border-white/15 bg-white/5 px-6 text-white hover:bg-white/10"
              >
                <a href="#map">
                  <span className="flex items-center gap-2">
                    <RouteIcon className="size-4" />
                    {t("contact.mapLabel")}
                  </span>
                </a>
              </Button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            <ContactPill
              icon={SparklesIcon}
              title={t("contact.responseLabel")}
              text={t("contact.responseText")}
            />
            <ContactPill
              icon={MapPinnedIcon}
              title={t("contact.locationLabel")}
              text={t("contact.locationText")}
            />
            <ContactPill
              icon={MailIcon}
              title={t("contact.supportLabel")}
              text={t("contact.supportText")}
            />
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        {/* Phone and e-mail side by side, then the three social profiles. */}
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-6">
          <a
            href={`tel:${PHONE}`}
            onClick={() => trackContact("phone", "contact_cards")}
            className="bento-card is-featured fancy-card-lift rounded-2xl p-5 lg:col-span-3"
          >
            <div className="flex items-center gap-3 text-(--accent)">
              <PhoneIcon className="size-5" />
              <span className="text-xs font-semibold tracking-[0.2em] uppercase">
                {t("contact.callButton")}
              </span>
            </div>
            <p className="mt-4 text-2xl font-semibold text-white">{PHONE}</p>
            <p className="mt-2 text-sm leading-6 text-white/75">{t("contact.callCardText")}</p>
          </a>

          <a
            href={`mailto:${EMAIL}`}
            onClick={() => trackContact("email", "contact_cards")}
            className="bento-card fancy-card-lift rounded-2xl p-5 lg:col-span-3"
          >
            <div className="flex items-center gap-3 text-(--accent)">
              <MailIcon className="size-5" />
              <span className="text-xs font-semibold tracking-[0.2em] uppercase">
                {t("contact.emailButton")}
              </span>
            </div>
            <p className="mt-4 text-2xl font-semibold text-white">{EMAIL}</p>
            <p className="mt-2 text-sm leading-6 text-white/75">{t("contact.emailCardText")}</p>
          </a>

          <a
            href={FACEBOOK_HREF}
            onClick={() => trackContact("facebook", "contact_cards")}
            target="_blank"
            rel="noreferrer"
            className="bento-card fancy-card-lift rounded-2xl p-5 lg:col-span-2"
          >
            <div className="flex items-center gap-3 text-(--accent)">
              <span className="flex size-5 items-center justify-center rounded-full border border-current text-[0.65rem] leading-none font-bold">
                f
              </span>
              <span className="text-xs font-semibold tracking-[0.2em] uppercase">
                {t("contact.facebookButton")}
              </span>
            </div>
            <p className="mt-4 text-sm leading-6 text-white/75">{t("contact.facebookCardText")}</p>
          </a>

          <a
            href={LINKEDIN_HREF}
            onClick={() => trackContact("linkedin", "contact_cards")}
            target="_blank"
            rel="noreferrer"
            className="bento-card fancy-card-lift rounded-2xl p-5 lg:col-span-2"
          >
            <div className="flex items-center gap-3 text-(--accent)">
              <span className="flex size-5 items-center justify-center rounded-full border border-current text-[0.65rem] leading-none font-bold">
                in
              </span>
              <span className="text-xs font-semibold tracking-[0.2em] uppercase">
                {t("contact.linkedinButton")}
              </span>
            </div>
            <p className="mt-4 text-sm leading-6 text-white/75">{t("contact.linkedinCardText")}</p>
          </a>

          <a
            href={TIKTOK_HREF}
            onClick={() => trackContact("tiktok", "contact_cards")}
            target="_blank"
            rel="noreferrer"
            className="bento-card fancy-card-lift relative rounded-2xl p-5 md:col-span-2 lg:col-span-2"
          >
            <span className="absolute top-4 right-4 rounded-full bg-linear-to-r from-(--color-secondary-warm) to-(--accent) px-2.5 py-0.5 text-[0.7rem] font-bold tracking-wide text-[#140814] uppercase shadow-[0_0_16px_rgb(255_0_127/0.45)]">
              {t("contact.newBadge")}
            </span>
            <div className="flex items-center gap-3 text-(--accent)">
              <TikTokIcon className="size-5" />
              <span className="text-xs font-semibold tracking-[0.2em] uppercase">
                {t("contact.tiktokButton")}
              </span>
            </div>
            <p className="mt-4 text-sm leading-6 text-white/75">{t("contact.tiktokCardText")}</p>
          </a>
        </div>
      </section>

      <section
        id={QUOTE_FORM_ANCHOR}
        className="mx-auto w-full max-w-3xl scroll-mt-28 px-6 pb-16 sm:pb-20"
        data-reveal
      >
        <div className="mb-8 text-center">
          <p className="fancy-eyebrow text-sm font-semibold tracking-[0.22em] text-(--accent) uppercase">
            {t("quoteForm.label")}
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance text-white sm:text-4xl">
            {t("quoteForm.title")}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-8 text-pretty text-white/78">
            {t("quoteForm.intro")}
          </p>
        </div>
        <QuoteRequestForm
          key={preset ? `${preset.service}-${preset.mode}-${preset.site}` : "default"}
          lang={lang}
          privacyHref="/adatkezeles"
          initialService={preset?.service}
          initialMode={preset?.mode}
          initialMessage={
            preset?.site ? t("quoteForm.siteCheckMessage", { url: preset.site }) : undefined
          }
        />
      </section>

      <section id="map" className="mx-auto w-full max-w-6xl px-6 pb-16 sm:pb-20" data-reveal>
        <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-stretch">
          <div className="bento-card rounded-3xl p-6 text-center sm:p-8">
            <p className="text-sm font-semibold tracking-[0.22em] text-(--accent) uppercase">
              {t("contact.mapLabel")}
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white">
              {t("contact.mapTitle")}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-left text-base leading-8 text-white/78">
              {t("contact.mapText")}
            </p>

            <div className="fancy-panel mt-8 rounded-2xl p-5 text-center">
              <p className="text-sm font-semibold text-white">{t("contact.mapLocationTitle")}</p>
              <p className="mt-2 text-left text-sm leading-7 text-white/72">
                {t("contact.mapLocationText")}
              </p>
            </div>
          </div>

          {/* The Google map loads only on request (two-click embed): Google
              may set cookies when it loads, which needs the visitor's
              consent. Until then a placeholder with the button shows. */}
          <div className="fancy-card relative h-105 overflow-hidden rounded-3xl">
            {showMap ? (
              <iframe
                title={t("contact.mapTitle")}
                src={SOPRON_MAP_HREF}
                className="h-full w-full"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-4 bg-[radial-gradient(circle_at_50%_45%,color-mix(in_oklab,var(--color-accent),transparent_85%),transparent_55%),repeating-linear-gradient(0deg,rgb(255_255_255/3%)_0_1px,transparent_1px_40px),repeating-linear-gradient(90deg,rgb(255_255_255/3%)_0_1px,transparent_1px_40px)] px-6 text-center">
                <MapPinIcon className="size-9 text-(--accent)" aria-hidden="true" />
                <span className="text-sm font-semibold text-white/80">
                  {t("contact.mapLocationTitle")}
                </span>
                <button
                  type="button"
                  onClick={() => setShowMap(true)}
                  className="rounded-xl bg-linear-to-r from-(--color-secondary-warm) to-(--accent) px-5 py-2.5 text-sm font-bold text-[#140814] transition-transform hover:-translate-y-0.5"
                >
                  {t("contact.mapShow")}
                </button>
                <p className="max-w-sm text-xs leading-5 text-white/60">
                  {t("contact.mapConsent")}
                </p>
                <a
                  href={SOPRON_MAPS_LINK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-(--accent) underline underline-offset-4 hover:text-white"
                >
                  {t("contact.mapOpen")}
                </a>
              </div>
            )}
          </div>
        </div>
      </section>

      <section
        className="border-y border-white/10 bg-[linear-gradient(140deg,rgba(11,15,25,0.92),rgba(15,21,40,0.96))]"
        data-reveal
      >
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-6 px-6 py-16 text-center sm:py-20">
          <p className="text-sm font-semibold tracking-[0.24em] text-(--accent) uppercase">
            {t("contact.closingTitle")}
          </p>
          <h2 className="max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            {t("contact.closingTitle")}
          </h2>
          <p className="w-full max-w-3xl text-left text-base leading-8 text-slate-200 sm:text-lg">
            {t("contact.closingText")}
          </p>
        </div>
      </section>
    </div>
  );
}
