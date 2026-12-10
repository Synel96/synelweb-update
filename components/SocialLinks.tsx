import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { trackEvent, type ContactMethod } from "@/src/analytics";

export const FACEBOOK_HREF = "https://www.facebook.com/profile.php?id=61586963195763";
export const LINKEDIN_HREF = "https://www.linkedin.com/in/szilveszter-nemeth-636689332/";
export const TIKTOK_HREF = "https://www.tiktok.com/@synelweb";

// TikTok's note mark (lucide has no brand icons).
export function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-1.84-2.48V9.78a5.68 5.68 0 1 0 4.93 5.62V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48z" />
    </svg>
  );
}

function Letters({ children }: { children: string }) {
  return (
    <span aria-hidden="true" className="text-[0.8rem] leading-none font-bold">
      {children}
    </span>
  );
}

const PROFILES: {
  method: ContactMethod;
  href: string;
  labelKey: string;
  icon: ReactNode;
  isNew?: boolean;
}[] = [
  {
    method: "facebook",
    href: FACEBOOK_HREF,
    labelKey: "contact.facebookButton",
    icon: <Letters>f</Letters>,
  },
  {
    method: "linkedin",
    href: LINKEDIN_HREF,
    labelKey: "contact.linkedinButton",
    icon: <Letters>in</Letters>,
  },
  {
    method: "tiktok",
    href: TIKTOK_HREF,
    labelKey: "contact.tiktokButton",
    icon: <TikTokIcon className="size-4" />,
    isNew: true,
  },
];

// A row of round icon links to the Synelweb social profiles, used in the
// mobile drawer and the footer. `location` tells the clicks apart in analytics.
export function SocialLinks({
  location,
  className = "",
}: {
  location: string;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <ul aria-label={t("footer.socialLinks")} className={`flex items-center gap-3 ${className}`}>
      {PROFILES.map((p) => (
        <li key={p.method} className="relative">
          <a
            href={p.href}
            target="_blank"
            rel="noreferrer"
            aria-label={p.isNew ? `${t(p.labelKey)} (${t("contact.newBadge")})` : t(p.labelKey)}
            onClick={() => trackEvent("contact_click", { method: p.method, location })}
            className="flex size-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition-colors hover:border-(--accent) hover:text-(--accent)"
          >
            {p.icon}
          </a>
          {p.isNew && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-2 -right-3 rounded-full bg-linear-to-r from-(--color-secondary-warm) to-(--accent) px-1.5 py-px text-[0.55rem] font-bold tracking-wide text-[#140814] uppercase shadow-[0_0_10px_rgb(255_0_127/0.45)]"
            >
              {t("contact.newBadge")}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
