// https://vike.dev/Head

import "./Layout.css";
import { usePageContext } from "vike-react/usePageContext";
import { SITE_URL } from "../components/site";
import { buildMeta, toMetaDescription, toPostTitle, toProjectTitle } from "../src/seo";
import { DEFAULT_LANG, type SupportedLang } from "../src/i18n-config";
import {
  BLOG_POST_LANG,
  isRegionalLogicalPath,
  localizePath,
  normalizeLogicalPath,
} from "../src/localizedRoutes";
import {
  BREADCRUMB_LABELS,
  REGIONAL_BREADCRUMB_LABELS,
  buildBlogPostingJsonLd,
  buildBreadcrumbJsonLd,
  buildOrganizationJsonLd,
  buildRegionalServiceJsonLd,
  buildWebSiteJsonLd,
  isKnownLogicalPath,
  type BreadcrumbItem,
} from "../src/structuredData";
import { withCloudinaryAutoParams } from "@/src/cloudinary";
import { isRegionalLandingPath, REGIONAL_CONTENT } from "@/src/regionalPages";

type BlogDetailData = {
  post?: {
    title?: string;
    description?: string;
    previewImageUrl?: string;
    createdAt?: string;
    updatedAt?: string;
    language?: SupportedLang;
    translations?: SupportedLang[];
  } | null;
  // A project's own page (pages/projects/@slug).
  project?: {
    name?: string;
    description?: string;
    previewImage?: string;
  } | null;
};

function toAbsoluteUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";

  try {
    return new URL(trimmed, SITE_URL).toString();
  } catch {
    return "";
  }
}

const OG_LOCALES: Record<SupportedLang, string> = { hu: "hu_HU", en: "en_US", de: "de_DE" };

export function Head() {
  const pageContext = usePageContext() as {
    urlPathname: string;
    lang?: SupportedLang;
    data?: BlogDetailData;
  };
  const lang = pageContext.lang ?? DEFAULT_LANG;
  const postTitle = pageContext.data?.post?.title?.trim() ?? "";
  const postDescription = pageContext.data?.post?.description?.trim() ?? "";
  const postPreviewImage = pageContext.data?.post?.previewImageUrl?.trim() ?? "";
  const postCreatedAt = pageContext.data?.post?.createdAt?.trim() ?? "";
  const postUpdatedAt = pageContext.data?.post?.updatedAt?.trim() ?? "";
  const project = pageContext.data?.project ?? null;
  const projectName = project?.name?.trim() ?? "";
  const projectDescription = project?.description?.trim() ?? "";
  const projectImage = project?.previewImage?.trim() ?? "";
  const resolvedPostImage = postPreviewImage
    ? toAbsoluteUrl(withCloudinaryAutoParams(postPreviewImage))
    : projectImage
      ? toAbsoluteUrl(withCloudinaryAutoParams(projectImage))
      : "";
  const pageTitle = postTitle
    ? toPostTitle(postTitle)
    : projectName
      ? toProjectTitle(projectName, lang)
      : null;
  const pageDescription = postDescription || projectDescription;
  const meta = buildMeta({
    pathname: pageContext.urlPathname,
    lang,
    title: pageTitle,
    description: pageDescription ? toMetaDescription(pageDescription) : null,
    image: resolvedPostImage || null,
    postLangs: pageContext.data?.post?.translations ?? null,
  });
  const postLanguage = pageContext.data?.post?.language ?? BLOG_POST_LANG;

  const logicalPath = normalizeLogicalPath(pageContext.urlPathname);
  const isBlogPostPage = logicalPath.startsWith("/blog/") && logicalPath.length > "/blog/".length;
  const homeItem: BreadcrumbItem = {
    name: BREADCRUMB_LABELS[lang]["/"],
    url: new URL(localizePath("/", lang), SITE_URL).toString(),
  };

  let breadcrumbItems: BreadcrumbItem[] | null = null;
  if (isBlogPostPage && postTitle) {
    breadcrumbItems = [
      homeItem,
      {
        name: BREADCRUMB_LABELS[lang]["/blog"],
        url: new URL(localizePath("/blog", lang), SITE_URL).toString(),
      },
      { name: postTitle, url: meta.canonicalUrl },
    ];
  } else if (projectName && logicalPath.startsWith("/projects/")) {
    breadcrumbItems = [
      homeItem,
      {
        name: BREADCRUMB_LABELS[lang]["/projects"],
        url: new URL(localizePath("/projects", lang), SITE_URL).toString(),
      },
      { name: projectName, url: meta.canonicalUrl },
    ];
  } else if (isRegionalLogicalPath(logicalPath)) {
    breadcrumbItems = [
      homeItem,
      {
        name: BREADCRUMB_LABELS[lang]["/services"],
        url: new URL(localizePath("/services", lang), SITE_URL).toString(),
      },
      { name: REGIONAL_BREADCRUMB_LABELS[logicalPath], url: meta.canonicalUrl },
    ];
  } else if (logicalPath !== "/" && isKnownLogicalPath(logicalPath)) {
    breadcrumbItems = [
      homeItem,
      { name: BREADCRUMB_LABELS[lang][logicalPath], url: meta.canonicalUrl },
    ];
  }

  const regionalServiceJsonLd = isRegionalLandingPath(logicalPath)
    ? buildRegionalServiceJsonLd({
        url: meta.canonicalUrl,
        name: REGIONAL_CONTENT[logicalPath].title,
        description: meta.description,
        areasServed: REGIONAL_CONTENT[logicalPath].areasServed,
      })
    : null;

  const blogPostingJsonLd =
    isBlogPostPage && postTitle
      ? buildBlogPostingJsonLd({
          url: meta.canonicalUrl,
          title: postTitle,
          description: postDescription,
          image: resolvedPostImage,
          datePublished: postCreatedAt,
          dateModified: postUpdatedAt,
          language: postLanguage,
          authorUrl: new URL(localizePath("/about", postLanguage), SITE_URL).toString(),
        })
      : null;

  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html: `(() => {
  if (!Array.prototype.at) {
    Object.defineProperty(Array.prototype, "at", {
      value: function (n) {
        const len = this.length >>> 0;
        let index = Number(n) || 0;
        if (index < 0) index += len;
        if (index < 0 || index >= len) return undefined;
        return this[index];
      },
      writable: true,
      enumerable: false,
      configurable: true
    });
  }

  if (!String.prototype.at) {
    Object.defineProperty(String.prototype, "at", {
      value: function (n) {
        const s = String(this);
        const len = s.length;
        let index = Number(n) || 0;
        if (index < 0) index += len;
        if (index < 0 || index >= len) return undefined;
        return s.charAt(index);
      },
      writable: true,
      enumerable: false,
      configurable: true
    });
  }
})();`,
        }}
      />
      <meta name="google" content="notranslate" />
      <link rel="icon" type="image/svg+xml" href="/sw-favicon.svg" />
      <link rel="dns-prefetch" href="https://res.cloudinary.com" />
      <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />
      <link rel="canonical" href={meta.canonicalUrl} />

      {/* hreflang alternates — tells Google which URL serves which language */}
      {meta.alternates.map((alt) => (
        <link key={alt.hreflang} rel="alternate" hrefLang={alt.hreflang} href={alt.href} />
      ))}

      {/* Open Graph / Social Media */}
      <meta property="og:type" content="website" />
      <meta property="og:locale" content={OG_LOCALES[lang]} />
      <meta property="og:url" content={meta.canonicalUrl} />
      {/* og:title and og:description come from vike-react (the title and
          description settings); repeating them here doubled the tags. */}
      <meta property="og:image" content={meta.image} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:url" content={meta.canonicalUrl} />
      <meta name="twitter:title" content={meta.title} />
      <meta name="twitter:description" content={meta.description} />
      <meta name="twitter:image" content={meta.image} />

      {/* JSON-LD Schema.org */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildOrganizationJsonLd()) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildWebSiteJsonLd()) }}
      />

      {breadcrumbItems ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(buildBreadcrumbJsonLd(breadcrumbItems)),
          }}
        />
      ) : null}

      {regionalServiceJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(regionalServiceJsonLd) }}
        />
      ) : null}

      {blogPostingJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(blogPostingJsonLd) }}
        />
      ) : null}

      {/* Both font files (see pages/Layout.css): Geist for all text, high
          priority as the hero headline (the LCP) uses it; Orbitron for the
          navbar wordmark. */}
      <link
        rel="preload"
        href="/fonts/geist-1.8.2-latin-wght-normal.woff2"
        as="font"
        type="font/woff2"
        crossOrigin="anonymous"
        fetchPriority="high"
      />
      <link
        rel="preload"
        href="/fonts/orbitron-5.2.8-latin-600-normal.woff2"
        as="font"
        type="font/woff2"
        crossOrigin="anonymous"
      />
    </>
  );
}
