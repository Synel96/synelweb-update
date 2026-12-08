import type { TFunction } from "i18next";
import type { AuditItem, AuditStatus, SitePlatform } from "@/src/services/siteCheckService";
import type { AppLang } from "@/src/services/serviceCardsService";

export type AuditGroup = "seo" | "tech" | "privacy";

// Items with their own text for "fail"; the rest say the same as "warn".
const FAIL_TEXT = new Set([
  "title",
  "description",
  "h1",
  "indexable",
  "viewport",
  "https",
  "robots",
  "pageWeight",
  "fonts",
  "consent",
  "privacyPolicy",
]);

const LEGAL_PAGES = new Set(["privacyPolicy", "imprint", "terms"]);

const SEVERITY: Record<AuditStatus, number> = { fail: 0, warn: 1, info: 2, pass: 3 };

// Problems first, keeping the backend's order within a status.
export function sortAuditItems(items: AuditItem[]): AuditItem[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => SEVERITY[a.item.status] - SEVERITY[b.item.status] || a.index - b.index)
    .map(({ item }) => item);
}

function variant(item: AuditItem): string {
  if (item.id === "structuredData") {
    const types = Array.isArray(item.data.types) ? item.data.types : [];
    if (item.status === "fail" || (Number(item.data.invalid) > 0 && types.length === 0)) {
      return "invalid";
    }
    if (types.length === 0) return "missing";
    if (!item.data.hasBusiness) return "noBusiness";
    return Number(item.data.invalid) > 0 ? "invalid" : "pass";
  }
  if (item.id === "trackers") {
    const tracking = Array.isArray(item.data.tracking) ? item.data.tracking.length : 0;
    const cookieless = Array.isArray(item.data.cookieless) ? item.data.cookieless.length : 0;
    if (tracking && cookieless) return "both";
    return tracking ? "tracking" : cookieless ? "cookieless" : "none";
  }
  if (item.id === "consent" && item.status === "pass") {
    if (!Number(item.data.tracking)) return "notNeeded";
    return Array.isArray(item.data.tools) && item.data.tools.length > 0 ? "passTool" : "pass";
  }
  // Tracking, no separate cookie notice, but a privacy notice that may cover it.
  if (item.id === "cookiePolicy" && item.status === "info" && item.data.inPrivacy) {
    return "inPrivacy";
  }
  // What is behind the link to a legal page (backend: legal_pages.py).
  if (LEGAL_PAGES.has(item.id) && typeof item.data.problem === "string") {
    return item.data.problem === "noAuthority" && item.data.authority === "other"
      ? "noAuthorityOther"
      : item.data.problem;
  }
  // No imprint page, but the company details are on the page (the footer).
  if (item.id === "imprint" && item.status === "pass" && item.data.onPage === true) {
    return "passOnPage";
  }
  if (LEGAL_PAGES.has(item.id) && item.status === "pass" && item.data.checked === true) {
    return "passChecked";
  }
  if (item.id === "video" && item.status === "info") {
    return Number(item.data.count) > 0 ? "scripted" : "none";
  }
  if (item.status === "fail" && !FAIL_TEXT.has(item.id)) return "warn";
  return item.status;
}

// Video format ids as people know them.
const FORMAT_NAMES: Record<string, string> = { webm: "WebM", hevc: "HEVC", mp4: "MP4" };

function formatName(value: string, t: TFunction): string {
  if (value === "auto") return t("siteCheck.audit.autoFormat");
  // Ids of missing imprint data (address, email, taxNumber, hosting).
  const named = t(`siteCheck.audit.values.${value}`, { defaultValue: "" });
  return named || FORMAT_NAMES[value] || value;
}

// The label and the explanation of one item, in the page's language; null
// for an item this version of the site has no text for.
export function describeAuditItem(
  group: AuditGroup,
  item: AuditItem,
  t: TFunction,
  lang: AppLang
): { label: string; message: string } | null {
  const base = `siteCheck.audit.${group}.${item.id}`;
  const key = `${base}.${variant(item)}`;
  if (!t(key, { defaultValue: "" })) return null;

  const numberFormat = new Intl.NumberFormat(
    lang === "en" ? "en-US" : lang === "de" ? "de-DE" : "hu-HU"
  );
  const params: Record<string, string> = {};
  for (const [name, value] of Object.entries(item.data)) {
    if (typeof value === "number") params[name] = numberFormat.format(value);
    else if (Array.isArray(value))
      params[name] = value.map((entry) => formatName(entry, t)).join(", ");
    else if (typeof value === "string") params[name] = value;
  }
  return { label: t(`${base}.label`), message: t(key, params) };
}

// The help text of an item ("What does this mean?"), or "" when there is none.
export function auditItemHelp(group: AuditGroup, item: AuditItem, t: TFunction): string {
  return t(`siteCheck.audit.${group}.${item.id}.help`, { defaultValue: "" });
}

export function countByStatus(items: AuditItem[]): Record<AuditStatus, number> {
  const counts: Record<AuditStatus, number> = { fail: 0, warn: 0, info: 0, pass: 0 };
  for (const item of items) counts[item.status] += 1;
  return counts;
}

// The "What is the site built with?" line: the headline and a note.
export function describePlatform(
  platform: SitePlatform,
  t: TFunction
): { headline: string; note: string } {
  const theme = platform.theme
    ? t("siteCheck.audit.platform.themeSuffix", { theme: platform.theme })
    : "";
  if (platform.kind === "builder" && platform.builder) {
    const name = [platform.builder, ...platform.addons].join(" + ") + theme;
    return {
      headline: t("siteCheck.audit.platform.builder", { name }),
      note: t("siteCheck.audit.platform.builderNote"),
    };
  }
  if (platform.kind === "custom" && platform.frameworks.length > 0) {
    return {
      headline: t("siteCheck.audit.platform.custom", { name: platform.frameworks.join(", ") }),
      note: t("siteCheck.audit.platform.customNote"),
    };
  }
  return { headline: t("siteCheck.audit.platform.unknown"), note: "" };
}
