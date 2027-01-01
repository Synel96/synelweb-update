import { DEFAULT_LANG, SUPPORTED_LANGS, type SupportedLang } from "./i18n-config";

export const KNOWN_LOGICAL_PATHS = [
  "/",
  "/about",
  "/services",
  "/web-design",
  "/google-ads",
  "/crm",
  "/ai-chatbot",
  "/site-check",
  "/projects",
  "/certificates",
  "/blog",
  "/technology",
  "/contact",
] as const;

export type KnownLogicalPath = (typeof KNOWN_LOGICAL_PATHS)[number];

const LOCALIZED_SEGMENTS: Record<Exclude<KnownLogicalPath, "/">, Record<SupportedLang, string>> = {
  "/about": {
    en: "about",
    hu: "rolam",
    de: "ueber-mich",
  },
  "/services": {
    en: "services",
    hu: "szolgaltatasok",
    de: "dienstleistungen",
  },
  "/web-design": {
    en: "website-design",
    hu: "weboldal-keszites",
    de: "webdesign",
  },
  "/google-ads": {
    en: "google-ads-management",
    hu: "google-ads-kezeles",
    de: "google-ads-betreuung",
  },
  "/crm": {
    en: "crm-system",
    hu: "crm-rendszer",
    de: "crm-system",
  },
  "/ai-chatbot": {
    en: "ai-chatbot-development",
    hu: "ai-chatbot-fejlesztes",
    de: "ki-chatbot-entwicklung",
  },
  "/site-check": {
    en: "website-check",
    hu: "weboldal-ellenorzes",
    de: "website-check",
  },
  "/projects": {
    en: "projects",
    hu: "projektek",
    de: "projekte",
  },
  "/certificates": {
    en: "certificates",
    hu: "tanusitvanyok",
    de: "zertifikate",
  },
  "/blog": {
    en: "blog",
    hu: "blog",
    de: "blog",
  },
  "/technology": {
    en: "technology",
    hu: "technologia",
    de: "technologie",
  },
  "/contact": {
    en: "contact",
    hu: "kapcsolat",
    de: "kontakt",
  },
};

// Regional landing pages exist in one language only (they target one market:
// Sopron in Hungarian, Burgenland & Vienna in German), so they have no
// cross-language siblings. In any other language they fall back to the
// services page, e.g. when the language switcher is used on them.
export const REGIONAL_PAGES = {
  "/sopron": { lang: "hu", segment: "weboldal-keszites-sopron", fallback: "/services" },
  "/austria": { lang: "de", segment: "webdesign-burgenland-wien", fallback: "/services" },
} as const satisfies Record<
  string,
  { lang: SupportedLang; segment: string; fallback: Exclude<KnownLogicalPath, "/"> }
>;

export type RegionalLogicalPath = keyof typeof REGIONAL_PAGES;

export function isRegionalLogicalPath(path: string): path is RegionalLogicalPath {
  return Object.prototype.hasOwnProperty.call(REGIONAL_PAGES, path);
}

// Legal pages are Hungarian only and live at the root, without a language
// prefix (/impresszum, not /hu/impresszum).
export const LEGAL_PATHS = ["/adatkezeles", "/impresszum", "/aszf"] as const;

export function isLegalLogicalPath(path: string): boolean {
  return (LEGAL_PATHS as readonly string[]).includes(path);
}

// Blog posts are written in Hungarian; English and German are optional per
// post. A language without a translation shows the Hungarian text inside a
// translated page frame.
export const BLOG_POST_LANG: SupportedLang = "hu";

export function isBlogPostLogicalPath(path: string): boolean {
  return /^\/blog\/[^/]+$/.test(path);
}

// A project's own page (/projects/<slug>), shown under the localized
// projects segment (/hu/projektek/<slug>).
export function isProjectDetailLogicalPath(path: string): boolean {
  return /^\/projects\/[^/]+$/.test(path);
}

// Never matches a page, so a regional page asked for in the wrong language
// (e.g. /en/sopron) is a 404 instead of the page in the wrong language.
const UNAVAILABLE_LOGICAL_PATH = "/__unavailable";

const LOGICAL_BY_SEGMENT = Object.fromEntries(
  SUPPORTED_LANGS.map((lang) => [
    lang,
    Object.fromEntries(
      Object.entries(LOCALIZED_SEGMENTS).map(([logicalPath, localizedByLang]) => [
        localizedByLang[lang],
        logicalPath,
      ])
    ),
  ])
) as Record<SupportedLang, Record<string, Exclude<KnownLogicalPath, "/">>>;

export function normalizeLogicalPath(path: string) {
  if (!path || path === "/") return "/";
  const stripped = path.replace(/[?#].*$/, "").replace(/\/+$/, "");
  return stripped.startsWith("/") ? stripped : `/${stripped}`;
}

export function localizePath(path: string, lang: SupportedLang): string {
  // Accept both logical paths ("/contact") and already-prefixed paths
  // ("/en/contact") so callers can't produce a double-prefixed URL
  // (e.g. "/hu/en/contact") by passing the wrong kind of input.
  const { logicalPath } = resolveLanguageAndLogicalPath(path);
  const normalizedPath = normalizeLogicalPath(logicalPath);

  if (normalizedPath === "/") {
    return `/${lang}/`;
  }

  if (isRegionalLogicalPath(normalizedPath)) {
    const regional = REGIONAL_PAGES[normalizedPath];
    return regional.lang === lang
      ? `/${lang}/${regional.segment}`
      : localizePath(regional.fallback, lang);
  }

  const localizedSegment = LOCALIZED_SEGMENTS[normalizedPath as Exclude<KnownLogicalPath, "/">];
  if (localizedSegment) {
    return `/${lang}/${localizedSegment[lang]}`;
  }

  // A page below a localized one (/projects/<slug>) keeps its own part and
  // takes the parent's localized segment.
  const nested = /^(\/[^/]+)(\/.+)$/.exec(normalizedPath);
  const parentSegment = nested
    ? LOCALIZED_SEGMENTS[nested[1] as Exclude<KnownLogicalPath, "/">]
    : undefined;
  if (nested && parentSegment) {
    return `/${lang}/${parentSegment[lang]}${nested[2]}`;
  }

  return `/${lang}${normalizedPath}`;
}

export function toLogicalPath(path: string, lang: SupportedLang) {
  const normalizedPath = normalizeLogicalPath(path);

  if (normalizedPath === "/") {
    return "/";
  }

  const slug = normalizedPath.slice(1);
  for (const [logicalPath, regional] of Object.entries(REGIONAL_PAGES)) {
    if (regional.lang === lang && regional.segment === slug) return logicalPath;
  }
  if (isRegionalLogicalPath(normalizedPath)) return UNAVAILABLE_LOGICAL_PATH;
  const direct = LOGICAL_BY_SEGMENT[lang][slug];
  if (direct) return direct;
  const [first, ...rest] = slug.split("/");
  const parent = rest.length ? LOGICAL_BY_SEGMENT[lang][first] : undefined;
  return parent ? `${parent}/${rest.join("/")}` : normalizedPath;
}

export function resolveLanguageAndLogicalPath(pathname: string) {
  const segments = pathname.split("/").filter(Boolean);
  const maybeLang = segments[0] as SupportedLang | undefined;

  if (maybeLang && SUPPORTED_LANGS.includes(maybeLang)) {
    const localizedPath = segments.length > 1 ? `/${segments.slice(1).join("/")}` : "/";
    return {
      lang: maybeLang,
      logicalPath: toLogicalPath(localizedPath, maybeLang),
      hasLangPrefix: true,
    };
  }

  return {
    lang: DEFAULT_LANG,
    logicalPath: normalizeLogicalPath(pathname),
    hasLangPrefix: false,
  };
}

export function resolveCurrentLang(lang?: SupportedLang) {
  if (lang && SUPPORTED_LANGS.includes(lang)) {
    return lang;
  }

  if (typeof window !== "undefined") {
    return resolveLanguageAndLogicalPath(window.location.pathname).lang;
  }

  return DEFAULT_LANG;
}
