// Where a measured item of the site check is on the page, so the AI
// summary's actions can link to it. A reference is "<group>.<id>", e.g.
// "seo.title", "privacy.consent", "tech.pageWeight", "a11y.image-alt",
// "opportunity.render-blocking-resources", "metric.largest-contentful-paint",
// "field.lcp" or "score.performance".
export function siteCheckAnchorId(ref: string) {
  return `sc-${ref.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

// Scrolls to the item, opening its folded section first (the passed checks
// and calm sections start closed).
export function scrollToSiteCheckItem(ref: string, smooth = true) {
  if (typeof document === "undefined") return false;
  // An item not shown on its own (no text for it) falls back to its section.
  const element =
    document.getElementById(siteCheckAnchorId(ref)) ??
    document.getElementById(siteCheckAnchorId(ref.split(".")[0]));
  if (!element) return false;
  const details = element.closest("details");
  if (details && !details.open) details.open = true;
  element.scrollIntoView({ block: "center", behavior: smooth ? "smooth" : "auto" });
  // A short ring so the eye finds it.
  const ring = ["ring-2", "ring-(--accent)"];
  element.classList.add(...ring);
  window.setTimeout(() => element.classList.remove(...ring), 1800);
  return true;
}
