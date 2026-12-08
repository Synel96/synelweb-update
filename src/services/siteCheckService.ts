import { resolveApiBaseUrl } from "@/src/apiBaseUrl";
import { fetchWithTimeout } from "@/src/fetchWithTimeout";
import type { AppLang } from "@/src/services/serviceCardsService";

export type SiteCheckStrategy = "mobile" | "desktop";

export type SiteCheckResult = {
  url: string;
  finalUrl: string;
  strategy: SiteCheckStrategy;
  scores: {
    performance: number | null;
    accessibility: number | null;
    bestPractices: number | null;
    seo: number | null;
  };
  lab: Array<{ id: string; title: string; value: string; score: number | null }>;
  field: Array<{ id: "lcp" | "inp" | "cls"; percentile: number; category: string }>;
  // savingsMs: estimated loading time saved; clsSavings: layout shift
  // removed (CLS score). Either can be 0.
  opportunities: Array<{
    id: string;
    title: string;
    savingsMs: number;
    clsSavings?: number;
    value: string;
  }>;
  // The SEO basics read from the page's HTML (null when it couldn't be
  // fetched) and the technical details from the Lighthouse report. Missing
  // from checks made before these existed.
  seo?: {
    finalUrl: string;
    checks: AuditItem[];
    clientRendered: boolean;
    platform?: SitePlatform;
    privacy?: AuditItem[];
  } | null;
  tech?: AuditItem[];
  // The failed accessibility checks (Lighthouse runs axe-core for these),
  // heaviest first. Missing from checks made before this existed.
  accessibilityIssues?: AccessibilityIssue[];
  // What the device shows while the page loads (Lighthouse), as data URIs.
  screenshots?: { final: string | null; filmstrip: Array<{ timing: number; data: string }> };
};

export type AuditStatus = "pass" | "warn" | "fail" | "info";

export type AccessibilityIssue = {
  id: string;
  title: string;
  description: string;
  // How many elements fail the check, and a few of them.
  count: number;
  examples: string[];
};

// How the site was probably built (a guess from its source code).
export type SitePlatform = {
  builder: string | null;
  addons: string[];
  theme: string | null;
  frameworks: string[];
  kind: "builder" | "custom" | "unknown";
};

export type AuditItem = {
  id: string;
  status: AuditStatus;
  data: Record<string, number | string | boolean | string[]>;
};

// Why a check failed, for a matching message: the address is invalid, the
// site couldn't be loaded, too many checks, or Google/the server is busy.
export type SiteCheckError = "invalid" | "unreachable" | "throttled" | "busy";

export class SiteCheckFailure extends Error {
  constructor(public readonly reason: SiteCheckError) {
    super(reason);
  }
}

// A Lighthouse run takes 15-40 seconds; give it room.
const TIMEOUT_MS = 90_000;

export async function runSiteCheck(
  url: string,
  strategy: SiteCheckStrategy,
  lang: AppLang
): Promise<SiteCheckResult> {
  let response: Response;
  try {
    response = await fetchWithTimeout(
      `${resolveApiBaseUrl()}/api/site-check/`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ url, strategy, lang }),
      },
      TIMEOUT_MS
    );
  } catch {
    throw new SiteCheckFailure("busy");
  }

  if (response.ok) return (await response.json()) as SiteCheckResult;
  if (response.status === 400) throw new SiteCheckFailure("invalid");
  if (response.status === 422) throw new SiteCheckFailure("unreachable");
  if (response.status === 429) throw new SiteCheckFailure("throttled");
  throw new SiteCheckFailure("busy");
}

// The plain-language AI summary of a check (Google Gemini on the server),
// asked for after the measured results are on screen. Each action points at
// measured items by reference ("seo.title", "a11y.image-alt"); see
// siteCheckAnchorId for where they are on the page.
export type SiteCheckEffort = "small" | "medium" | "large";
// What is at stake beyond the work: a possible fine or the Google ranking.
// Set by the server from a fixed table, not by the AI.
export type SiteCheckRisk = "legal" | "ranking";

export type SiteCheckAction = {
  title: string;
  why: string;
  // What concretely to change; older answers have none.
  how?: string;
  effort: SiteCheckEffort;
  risk?: SiteCheckRisk;
  refs: string[];
};

export type SiteCheckSummary = {
  summary: string;
  actions: SiteCheckAction[];
};

// Above the backend's 45 s Gemini timeout, so the server gives up first.
const EXPLAIN_TIMEOUT_MS = 60_000;
// The site check page shows the results with their AI summary once both are
// in, waiting at most this long; a slower summary lands on the results later.
export const SUMMARY_WAIT_MS = 25_000;
// The server answers 202 while another request is already writing the same
// summary: ask again a little later, a few times.
const EXPLAIN_RETRIES = 3;
const EXPLAIN_RETRY_MS = 2_000;
const EFFORTS: readonly SiteCheckEffort[] = ["small", "medium", "large"];
const RISKS: readonly SiteCheckRisk[] = ["legal", "ranking"];

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function asSummary(body: unknown): SiteCheckSummary | null {
  if (!body || typeof body !== "object") return null;
  const { summary, actions } = body as { summary?: unknown; actions?: unknown };
  if (typeof summary !== "string" || !summary.trim()) return null;
  const valid = (Array.isArray(actions) ? actions : []).filter(
    (action): action is SiteCheckAction =>
      Boolean(action) &&
      typeof action.title === "string" &&
      typeof action.why === "string" &&
      (action.how === undefined || typeof action.how === "string") &&
      EFFORTS.includes(action.effort) &&
      Array.isArray(action.refs) &&
      action.refs.length > 0 &&
      action.refs.every((ref: unknown) => typeof ref === "string")
  );
  const labelled = valid.slice(0, 5).map((action) => {
    // An unknown label is dropped, the action itself kept.
    if (action.risk === undefined || RISKS.includes(action.risk)) return action;
    const { risk: _unknown, ...rest } = action;
    return rest;
  });
  return { summary, actions: labelled };
}

// The summary, or null when there is none (feature off, Gemini failing, the
// check expired, anything else): the page then simply shows no summary.
export async function explainSiteCheck(
  url: string,
  strategy: SiteCheckStrategy,
  lang: AppLang
): Promise<SiteCheckSummary | null> {
  for (let attempt = 0; attempt <= EXPLAIN_RETRIES; attempt += 1) {
    if (attempt > 0) await wait(EXPLAIN_RETRY_MS);
    try {
      const response = await fetchWithTimeout(
        `${resolveApiBaseUrl()}/api/site-check/explain/`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ url, strategy, lang }),
        },
        EXPLAIN_TIMEOUT_MS
      );
      if (response.status === 202) continue;
      if (!response.ok) return null;
      return asSummary(await response.json());
    } catch {
      return null;
    }
  }
  return null;
}

// The visitor's site compared with a competitor's (Google Gemini on the
// server), after both were checked the usual way. The verdict (which one is
// technically in better shape) is worked out by the server from the measured
// values, not by the AI.
export type SiteCheckVerdict = "own" | "competitor" | "even";

export type SiteCheckPoint = { title: string; detail: string };

// The areas the verdict is made of, each scored 0-100 on the server, and
// how much each one weighs (percent; an area measured on only one site is
// left out of both totals).
export const SITE_CHECK_AREAS = ["lighthouse", "seo", "privacy", "tech", "realUsers"] as const;
export type SiteCheckArea = (typeof SITE_CHECK_AREAS)[number];
export const SITE_CHECK_AREA_WEIGHTS: Record<SiteCheckArea, number> = {
  lighthouse: 50,
  seo: 15,
  privacy: 15,
  tech: 10,
  realUsers: 10,
};

export type SiteCheckStanding = {
  total: number | null;
  areas: Record<SiteCheckArea, number | null>;
  fails: number;
  warnings: number;
};

export type SiteCheckComparison = {
  // Null when the AI couldn't write it: the measured verdict is still there.
  summary: string | null;
  verdict: SiteCheckVerdict;
  ownStrengths: SiteCheckPoint[];
  competitorStrengths: SiteCheckPoint[];
  standing?: { own: SiteCheckStanding; competitor: SiteCheckStanding };
  // The areas both totals are made of.
  compared?: SiteCheckArea[];
};

const VERDICTS: readonly SiteCheckVerdict[] = ["own", "competitor", "even"];

function asPoints(value: unknown): SiteCheckPoint[] {
  return (Array.isArray(value) ? value : [])
    .filter(
      (point): point is SiteCheckPoint =>
        Boolean(point) &&
        typeof point.title === "string" &&
        typeof point.detail === "string" &&
        Boolean(point.title.trim())
    )
    .slice(0, 5);
}

const asNumber = (value: unknown) => (typeof value === "number" ? value : null);

function asStanding(value: unknown): SiteCheckStanding | null {
  if (!value || typeof value !== "object") return null;
  const { total, areas, fails, warnings } = value as Record<string, unknown>;
  const scored = (areas && typeof areas === "object" ? areas : {}) as Record<string, unknown>;
  return {
    total: asNumber(total),
    areas: Object.fromEntries(
      SITE_CHECK_AREAS.map((area) => [area, asNumber(scored[area])])
    ) as Record<SiteCheckArea, number | null>,
    fails: asNumber(fails) ?? 0,
    warnings: asNumber(warnings) ?? 0,
  };
}

export function asComparison(body: unknown): SiteCheckComparison | null {
  if (!body || typeof body !== "object") return null;
  const { summary, verdict, ownStrengths, competitorStrengths, standing, compared } =
    body as Record<string, unknown>;
  if (!VERDICTS.includes(verdict as SiteCheckVerdict)) return null;
  const sides = (standing && typeof standing === "object" ? standing : {}) as Record<
    string,
    unknown
  >;
  const own = asStanding(sides.own);
  const competitor = asStanding(sides.competitor);
  return {
    summary: typeof summary === "string" && summary.trim() ? summary : null,
    verdict: verdict as SiteCheckVerdict,
    ownStrengths: asPoints(ownStrengths),
    competitorStrengths: asPoints(competitorStrengths),
    ...(own && competitor ? { standing: { own, competitor } } : {}),
    ...(Array.isArray(compared)
      ? {
          compared: compared.filter((area): area is SiteCheckArea =>
            SITE_CHECK_AREAS.includes(area as SiteCheckArea)
          ),
        }
      : {}),
  };
}

// The comparison, or null when there is none at all (the check expired, the
// network failed); without the AI's text it still has the measured verdict.
export async function compareSiteChecks(
  url: string,
  competitor: string,
  strategy: SiteCheckStrategy,
  lang: AppLang
): Promise<SiteCheckComparison | null> {
  for (let attempt = 0; attempt <= EXPLAIN_RETRIES; attempt += 1) {
    if (attempt > 0) await wait(EXPLAIN_RETRY_MS);
    try {
      const response = await fetchWithTimeout(
        `${resolveApiBaseUrl()}/api/site-check/compare/`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ url, competitor, strategy, lang }),
        },
        EXPLAIN_TIMEOUT_MS
      );
      if (response.status === 202) continue;
      if (!response.ok) return null;
      return asComparison(await response.json());
    } catch {
      return null;
    }
  }
  return null;
}

// Two checks at once can find the server's few check slots taken: the one
// told "busy" waits a moment and tries once more.
export async function runSiteCheckWithRetry(
  url: string,
  strategy: SiteCheckStrategy,
  lang: AppLang,
  retryMs = 5_000
): Promise<SiteCheckResult> {
  try {
    return await runSiteCheck(url, strategy, lang);
  } catch (failure) {
    if (!(failure instanceof SiteCheckFailure) || failure.reason !== "busy") throw failure;
    await wait(retryMs);
    return runSiteCheck(url, strategy, lang);
  }
}
