import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TFunction } from "i18next";
import type { SiteCheckResult, SiteCheckSummary } from "@/src/services/siteCheckService";

// A stand-in for jsPDF that records the text written on each page.
const pages: string[][] = [];
vi.mock("jspdf", () => ({
  jsPDF: class {
    constructor() {
      pages.length = 0;
      pages.push([]);
    }
    addFileToVFS() {}
    addFont() {}
    setFont() {}
    setFontSize() {}
    setTextColor() {}
    setDrawColor() {}
    setFillColor() {}
    setLineWidth() {}
    rect() {}
    line() {}
    circle() {}
    addImage() {}
    getImageProperties() {
      return { width: 1, height: 1 };
    }
    splitTextToSize(value: string) {
      return [value];
    }
    text(value: string | string[]) {
      pages[pages.length - 1].push(...(Array.isArray(value) ? value : [value]));
    }
    addPage() {
      pages.push([]);
    }
    save() {}
  },
}));

import { downloadSiteCheckReport } from "./siteCheckReport";

const t = ((key: string) => key) as unknown as TFunction;

const RESULT: SiteCheckResult = {
  url: "https://pelda.hu",
  finalUrl: "https://pelda.hu/",
  strategy: "mobile",
  scores: { performance: 42, accessibility: 88, bestPractices: 96, seo: 91 },
  lab: [],
  field: [],
  opportunities: [],
};

const SUMMARY: SiteCheckSummary = {
  summary: "Lassú oldal.",
  actions: [{ title: "Gyorsítsd", why: "Ügyfelek.", effort: "large", refs: ["score.performance"] }],
};

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ arrayBuffer: async () => new ArrayBuffer(4) })
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("downloadSiteCheckReport", () => {
  it("puts the plain-language summary on the first page", async () => {
    await downloadSiteCheckReport(RESULT, t, "hu", new Date("2026-12-05T10:00:00Z"), SUMMARY);

    const first = pages[0];
    expect(first).toContain("siteCheck.summary.title");
    expect(first).toContain("Lassú oldal.");
    expect(first).toContain("1. Gyorsítsd");
    expect(first).toContain("siteCheck.summary.effort.large");
    expect(first).toContain("siteCheck.summary.aiNote");
    // Above the measured details.
    expect(first.indexOf("siteCheck.summary.title")).toBeLessThan(
      first.indexOf("siteCheck.fieldTitle")
    );
  });

  it("leaves the block out without a summary", async () => {
    await downloadSiteCheckReport(RESULT, t, "hu", new Date("2026-12-05T10:00:00Z"), null);

    expect(pages.flat()).not.toContain("siteCheck.summary.title");
    expect(pages[0]).toContain("siteCheck.fieldTitle");
  });

  it("puts the comparison first, then both sites' full results on pages of their own", async () => {
    const competitor: SiteCheckResult = {
      ...RESULT,
      url: "https://konkurens.hu",
      finalUrl: "https://konkurens.hu/",
      scores: { performance: 90, accessibility: 80, bestPractices: 96, seo: 91 },
    };
    await downloadSiteCheckReport(RESULT, t, "hu", new Date("2026-12-05T10:00:00Z"), SUMMARY, {
      own: RESULT,
      competitor,
      comparison: {
        summary: "A konkurens gyorsabb.\n\nA te oldalad akadálymentesebb.",
        verdict: "competitor",
        ownStrengths: [{ title: "Akadálymentesség", detail: "88 vs 80." }],
        competitorStrengths: [{ title: "Sebesség", detail: "90 vs 42." }],
        standing: {
          own: {
            total: 61.3,
            areas: { lighthouse: 79.3, seo: 50, privacy: 40, tech: 60, realUsers: null },
            fails: 4,
            warnings: 1,
          },
          competitor: {
            total: 88.6,
            areas: { lighthouse: 89.3, seo: 100, privacy: 90, tech: 80, realUsers: 100 },
            fails: 0,
            warnings: 2,
          },
        },
        compared: ["lighthouse", "seo", "privacy", "tech"],
      },
    });

    const [first, own, rival] = pages;
    expect(pages).toHaveLength(3);
    expect(first).toContain("siteCheck.compare.resultFor");
    expect(first).toContain("siteCheck.compare.verdict.competitor");
    expect(first).toContain("A konkurens gyorsabb.");
    expect(first).toContain("A te oldalad akadálymentesebb.");
    expect(first).toContain("• Akadálymentesség");
    expect(first).toContain("90 vs 42.");
    expect(first).toContain("siteCheck.compare.aiNote");
    // The totals and what they are made of.
    expect(first).toContain("siteCheck.compare.total");
    expect(first).toContain("61");
    expect(first).toContain("89");
    expect(first).toContain("siteCheck.compare.basisTitle");
    expect(first).toContain("siteCheck.compare.areas.lighthouse  ·  56%");
    expect(first).toContain("siteCheck.compare.areas.realUsers  ·  siteCheck.compare.leftOut");
    // The single site's summary isn't repeated in a comparison.
    expect(pages.flat()).not.toContain("Lassú oldal.");
    expect(own).toContain("siteCheck.compare.own");
    expect(own).toContain("siteCheck.fieldTitle");
    expect(rival).toContain("siteCheck.compare.competitor");
    expect(rival).toContain("https://konkurens.hu/");
  });

  it("still has both sites' results without an AI comparison", async () => {
    await downloadSiteCheckReport(RESULT, t, "hu", new Date(), null, {
      own: RESULT,
      competitor: { ...RESULT, url: "https://konkurens.hu", finalUrl: "" },
      comparison: null,
    });

    expect(pages.flat()).not.toContain("siteCheck.compare.aiNote");
    expect(pages).toHaveLength(3);
  });
});
