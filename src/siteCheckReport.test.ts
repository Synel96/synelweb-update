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
});
