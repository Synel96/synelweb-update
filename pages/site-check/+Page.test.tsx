import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithI18n } from "../../test/render";

const { usePageContext } = vi.hoisted(() => ({ usePageContext: vi.fn() }));
vi.mock("vike-react/usePageContext", () => ({ usePageContext }));

const {
  runSiteCheck,
  runSiteCheckWithRetry,
  explainSiteCheck,
  compareSiteChecks,
  trackEvent,
  downloadSiteCheckReport,
} = vi.hoisted(() => ({
  runSiteCheck: vi.fn(),
  runSiteCheckWithRetry: vi.fn(),
  explainSiteCheck: vi.fn(),
  compareSiteChecks: vi.fn(),
  trackEvent: vi.fn(),
  downloadSiteCheckReport: vi.fn(),
}));
vi.mock("@/src/services/siteCheckService", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/src/services/siteCheckService")>();
  return { ...actual, runSiteCheck, runSiteCheckWithRetry, explainSiteCheck, compareSiteChecks };
});
vi.mock("@/src/siteCheckReport", () => ({ downloadSiteCheckReport }));
vi.mock("@/src/analytics", () => ({ trackEvent }));

import Page from "./+Page";
import {
  SiteCheckFailure,
  SUMMARY_WAIT_MS,
  type SiteCheckResult,
} from "@/src/services/siteCheckService";

const RESULT: SiteCheckResult = {
  url: "https://pelda.hu",
  finalUrl: "https://www.pelda.hu/",
  strategy: "mobile",
  scores: { performance: 42, accessibility: 88, bestPractices: 96, seo: 91 },
  lab: [
    {
      id: "largest-contentful-paint",
      title: "Largest Contentful Paint",
      value: "5,2 s",
      score: 0.1,
    },
  ],
  field: [{ id: "lcp", percentile: 3400, category: "AVERAGE" }],
  opportunities: [
    {
      id: "render-blocking-resources",
      title: "Megjelenítést gátló erőforrások",
      savingsMs: 2100,
      value: "",
    },
  ],
};

function checkSite(url: string) {
  fireEvent.change(screen.getByPlaceholderText("pelda.hu"), { target: { value: url } });
  fireEvent.submit(screen.getByRole("button", { name: /Ellenőrzés/ }).closest("form")!);
}

// After a check the visitor picks a view: the AI summary or the report.
async function openView(name: RegExp) {
  fireEvent.click(await screen.findByRole("button", { name }));
}
const openTech = () => openView(/Technikai riport/);
const openAi = () => openView(/Közérthető AI-összefoglaló/);

describe("site check page", () => {
  beforeEach(() => {
    usePageContext.mockReturnValue({ lang: "hu" });
    explainSiteCheck.mockResolvedValue(null);
    Element.prototype.scrollIntoView = vi.fn();
  });
  afterEach(() => vi.clearAllMocks());

  it("checks a site on mobile and shows the scores, the wins and a quote link", async () => {
    runSiteCheck.mockResolvedValue(RESULT);
    await renderWithI18n(<Page />);

    checkSite("pelda.hu");

    expect(await screen.findByText("pelda.hu · Mobil")).toBeInTheDocument();
    await openTech();
    expect(runSiteCheck).toHaveBeenCalledWith("pelda.hu", "mobile", "hu");
    expect(screen.getByText(/Sürgősen javítandó/)).toBeInTheDocument();
    expect(screen.getByText("Megjelenítést gátló erőforrások")).toBeInTheDocument();
    expect(screen.getByText("kb. 2,1 mp gyorsulás")).toBeInTheDocument();
    expect(screen.getByText("Javítandó")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Kérj ajánlatot/ })).toHaveAttribute(
      "href",
      "/hu/kapcsolat?site=https%3A%2F%2Fpelda.hu#ajanlatkeres"
    );
    expect(trackEvent).toHaveBeenCalledWith("site_check_start", {
      strategy: "mobile",
      trigger: "form",
      mode: "single",
    });
    expect(trackEvent).toHaveBeenCalledWith("site_check_run", {
      strategy: "mobile",
      result: "success",
      mode: "single",
    });
    // Kept for the quote form.
    expect(JSON.parse(sessionStorage.getItem("synelweb:site-check")!).result.url).toBe(
      "https://pelda.hu"
    );
    expect(screen.getByRole("button", { name: /PDF riport letöltése/ })).toBeInTheDocument();
  });

  it("shows the results together with the AI summary, with a progress card meanwhile", async () => {
    runSiteCheck.mockResolvedValue(RESULT);
    let finish: (value: unknown) => void = () => {};
    explainSiteCheck.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await renderWithI18n(<Page />);

    checkSite("pelda.hu");

    // Measured, now the AI writes: the progress card says so, the results wait.
    expect(await screen.findByText("AI-összefoglaló írása…")).toBeInTheDocument();
    await waitFor(() =>
      expect(explainSiteCheck).toHaveBeenCalledWith("https://pelda.hu", "mobile", "hu")
    );
    expect(screen.getByText(/A mérés kész/)).toBeInTheDocument();
    expect(screen.queryByText("pelda.hu · Mobil")).toBeNull();

    const summary = {
      summary: "Lassú oldal, de a többi rendben.",
      actions: [
        {
          title: "Gyorsítsd a betöltést",
          why: "Elvesző ügyfelek.",
          effort: "medium",
          refs: ["opportunity.render-blocking-resources"],
        },
      ],
    };
    finish(summary);

    expect(await screen.findByText("pelda.hu · Mobil")).toBeInTheDocument();
    await openAi();
    expect(screen.getByText("Lassú oldal, de a többi rendben.")).toBeInTheDocument();
    expect(screen.queryByText("AI-összefoglaló írása…")).toBeNull();
    expect(screen.queryByText("Összefoglaló készül…")).toBeNull();
    expect(screen.getByText("Közepes munka")).toBeInTheDocument();
    // The action leads to its measured item: the report opens, the item is there.
    expect(document.getElementById("sc-opportunity-render-blocking-resources")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Gyorsítsd a betöltést/ }));
    await waitFor(() =>
      expect(document.getElementById("sc-opportunity-render-blocking-resources")).not.toBeNull()
    );
    expect(screen.getByRole("button", { name: /Technikai riport/ })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    // The PDF gets the summary that is on screen.
    fireEvent.click(screen.getByRole("button", { name: /PDF riport letöltése/ }));
    await waitFor(() => expect(downloadSiteCheckReport).toHaveBeenCalled());
    expect(downloadSiteCheckReport.mock.calls[0][4]).toEqual(summary);
  });

  it("shows the results without waiting for a slow summary, which lands later", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      runSiteCheck.mockResolvedValue(RESULT);
      let finish: (value: unknown) => void = () => {};
      explainSiteCheck.mockReturnValue(new Promise((resolve) => (finish = resolve)));
      await renderWithI18n(<Page />);

      checkSite("pelda.hu");
      expect(await screen.findByText("AI-összefoglaló írása…")).toBeInTheDocument();

      await vi.advanceTimersByTimeAsync(SUMMARY_WAIT_MS + 100);

      expect(await screen.findByText("pelda.hu · Mobil")).toBeInTheDocument();
      // The check is over: no progress card left to move the page later.
      expect(screen.queryByText("AI-összefoglaló írása…")).toBeNull();
      expect(screen.getByRole("textbox", { name: "A weboldal címe" })).toBeInTheDocument();
      await openAi();
      expect(screen.getByText("Összefoglaló készül…")).toBeInTheDocument();

      finish({ summary: "Később jött.", actions: [] });
      expect(await screen.findByText("Később jött.")).toBeInTheDocument();
      expect(screen.queryByText("Összefoglaló készül…")).toBeNull();
      expect(screen.queryByText(/Most nem sikerült/)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("brings the three ways to view the result into view once the check is over", async () => {
    runSiteCheck.mockResolvedValue(RESULT);
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = vi.fn(function (this: Element) {
      scrolled.push(this);
    });
    await renderWithI18n(<Page />);

    checkSite("pelda.hu");

    const picker = await screen.findByText("Kész a mérés. Hogyan nézed meg?");
    await waitFor(() => expect(scrolled.at(-1)?.contains(picker)).toBe(true));
    // The buttons themselves, not the whole result card.
    expect(scrolled.at(-1)?.contains(screen.getByText("pelda.hu · Mobil"))).toBe(false);
    expect(screen.getByRole("textbox", { name: "A weboldal címe" })).toBeInTheDocument();
  });

  it("says so when no summary could be written", async () => {
    runSiteCheck.mockResolvedValue(RESULT);
    explainSiteCheck.mockResolvedValue(null);
    await renderWithI18n(<Page />);

    checkSite("pelda.hu");

    expect(await screen.findByText("pelda.hu · Mobil")).toBeInTheDocument();
    await openAi();
    await waitFor(() => expect(screen.queryByText("Összefoglaló készül…")).toBeNull());
    expect(screen.queryByText("Közérthetően")).toBeNull();
    expect(screen.getByText(/Most nem sikerült AI-összefoglalót készíteni/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("puts the progress card in the form's place and offers three ways on", async () => {
    runSiteCheck.mockResolvedValue(RESULT);
    let finish: (value: unknown) => void = () => {};
    explainSiteCheck.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await renderWithI18n(<Page />);

    checkSite("pelda.hu");

    // The form is gone while the check runs; the progress card is there.
    expect(await screen.findByText("AI-összefoglaló írása…")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("pelda.hu")).toBeNull();

    finish(null);
    expect(await screen.findByText("Kész a mérés. Hogyan nézed meg?")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("pelda.hu")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Közérthető AI-összefoglaló/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Technikai riport/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /PDF riport letöltése/ })).toBeInTheDocument();
    // Nothing is open until a view is picked.
    expect(screen.queryByText("Megjelenítést gátló erőforrások")).toBeNull();
    expect(screen.getByText("Most nem sikerült")).toBeInTheDocument();
  });

  it("explains a site that can't be loaded", async () => {
    runSiteCheck.mockRejectedValue(new SiteCheckFailure("unreachable"));
    await renderWithI18n(<Page />);

    checkSite("nincs-ilyen.hu");

    expect(await screen.findByRole("alert")).toHaveTextContent(/nem sikerült betölteni/);
    expect(trackEvent).toHaveBeenCalledWith("site_check_run", {
      strategy: "mobile",
      result: "error",
      reason: "unreachable",
      mode: "single",
    });
  });

  it("labels layout-shift wins and doesn't praise a weak page without listed wins", async () => {
    runSiteCheck.mockResolvedValue({
      ...RESULT,
      scores: { ...RESULT.scores, performance: 72 },
      opportunities: [
        {
          id: "cls-culprits-insight",
          title: "Layout shift culprits",
          savingsMs: 0,
          clsSavings: 0.38,
          value: "",
        },
      ],
    });
    await renderWithI18n(<Page />);
    checkSite("pelda.hu");
    await openTech();
    expect(await screen.findByText("Kevesebb elrendezés-ugrálás (CLS)")).toBeInTheDocument();
  });

  it("lists the accessibility issues with how many elements fail", async () => {
    runSiteCheck.mockResolvedValue({
      ...RESULT,
      accessibilityIssues: [
        {
          id: "image-alt",
          title: "A képeknek nincs alternatív szövege",
          description: "A képernyőolvasók nem tudják felolvasni.",
          count: 4,
          examples: ["img.hero"],
        },
      ],
    });
    await renderWithI18n(<Page />);
    checkSite("pelda.hu");
    await openTech();
    expect(await screen.findByText("Akadálymentességi hibák")).toBeInTheDocument();
    expect(screen.getByText("A képeknek nincs alternatív szövege")).toBeInTheDocument();
    expect(screen.getByText("4 elem")).toBeInTheDocument();
    expect(screen.getByText("img.hero")).toBeInTheDocument();
  });

  it("says so when the accessibility check found nothing", async () => {
    runSiteCheck.mockResolvedValue({ ...RESULT, accessibilityIssues: [] });
    await renderWithI18n(<Page />);
    checkSite("pelda.hu");
    await openTech();
    expect(
      await screen.findByText("Az automatikus ellenőrzés nem talált akadálymentességi hibát.")
    ).toBeInTheDocument();
  });

  it("only says 'nice work' when performance is 90+", async () => {
    runSiteCheck.mockResolvedValue({
      ...RESULT,
      scores: { ...RESULT.scores, performance: 72 },
      opportunities: [],
    });
    await renderWithI18n(<Page />);
    checkSite("pelda.hu");
    await openTech();
    expect(await screen.findByText(/van mit javítani/)).toBeInTheDocument();
    expect(screen.queryByText(/szép munka/)).not.toBeInTheDocument();
  });

  it("lists the SEO basics and technical details, problems first", async () => {
    runSiteCheck.mockResolvedValue({
      ...RESULT,
      seo: {
        finalUrl: "https://www.pelda.hu/",
        clientRendered: true,
        platform: {
          builder: "WordPress",
          addons: ["Elementor"],
          theme: "astra",
          frameworks: [],
          kind: "builder",
        },
        checks: [
          { id: "h1", status: "pass", data: { count: 1 } },
          {
            id: "structuredData",
            status: "warn",
            data: { types: [], invalid: 0, hasBusiness: false },
          },
        ],
      },
      tech: [{ id: "fonts", status: "warn", data: { count: 7, kb: 210 } }],
    });
    await renderWithI18n(<Page />);

    checkSite("pelda.hu");
    await openTech();

    // The headings also appear in "What the check measures" further down.
    expect(await screen.findByText(/Nincs strukturált adat/)).toBeInTheDocument();
    expect(screen.getAllByText("SEO-alapok")).toHaveLength(2);
    expect(screen.getByText(/Nincs strukturált adat/)).toBeInTheDocument();
    // Passed checks wait behind "+N OK".
    expect(screen.queryByText("Pontosan egy fő címsor van.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "+1 rendben – mutasd" }));
    expect(screen.getByText("Pontosan egy fő címsor van.")).toBeInTheDocument();
    // "?" explains the item in place.
    fireEvent.click(screen.getByRole("button", { name: "Strukturált adatok: Mit jelent ez?" }));
    expect(screen.getByText(/Rejtett, géppel olvasható adatok/)).toBeInTheDocument();
    expect(screen.getByText("0 hiba · 1 javítandó · 1 rendben")).toBeInTheDocument();
    expect(
      screen.getByText("Valószínűleg: WordPress + Elementor (astra sablon).")
    ).toBeInTheDocument();
    expect(screen.getByText(/a böngésző rakja össze JavaScripttel/)).toBeInTheDocument();
    expect(screen.getAllByText("Technikai részletek")).toHaveLength(2);
    expect(screen.getByText(/7 betűfájl \(210 kB\)/)).toBeInTheDocument();
  });

  it("says so when the SEO basics couldn't be fetched", async () => {
    runSiteCheck.mockResolvedValue({ ...RESULT, seo: null, tech: [] });
    await renderWithI18n(<Page />);

    checkSite("pelda.hu");
    await openTech();

    expect(await screen.findByText(/SEO-alapokat most nem sikerült lekérni/)).toBeInTheDocument();
    expect(screen.getAllByText("Technikai részletek")).toHaveLength(1);
  });

  it("shows what the phone saw and the privacy checks", async () => {
    runSiteCheck.mockResolvedValue({
      ...RESULT,
      screenshots: {
        final: "data:image/jpeg;base64,AAAA",
        filmstrip: [
          { timing: 400, data: "data:image/jpeg;base64,AAAA" },
          { timing: 1200, data: "data:image/jpeg;base64,AAAA" },
        ],
      },
      seo: {
        finalUrl: "https://pelda.hu/",
        clientRendered: false,
        checks: [],
        privacy: [
          { id: "consent", status: "fail", data: { tracking: 1, tools: [] } },
          { id: "privacyPolicy", status: "pass", data: {} },
        ],
      },
      tech: [],
    });
    await renderWithI18n(<Page />);

    checkSite("pelda.hu");
    await openTech();

    expect(await screen.findByText("Így látja a telefon")).toBeInTheDocument();
    expect(screen.getByText("0,4 mp")).toBeInTheDocument();
    expect(screen.getByText("1,2 mp")).toBeInTheDocument();
    expect(screen.getByText("Adatvédelem és jogi oldalak")).toBeInTheDocument();
    expect(screen.getByText(/1 sütit használó szolgáltatás fut/)).toBeInTheDocument();
    expect(screen.getByText(/nem jogi tanácsadás/)).toBeInTheDocument();
  });

  it("has a keyword h1 and answers the common questions", async () => {
    const { container } = await renderWithI18n(<Page />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Ingyenes weboldal elemzés, SEO elemzés és sebességteszt"
    );
    expect(screen.getByText("Mi számít jó pontszámnak?")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Mire jó egy ingyenes weboldal elemzés?" })
    ).toBeInTheDocument();
    const faqJsonLd = Array.from(container.querySelectorAll('script[type="application/ld+json"]'))
      .map((el) => JSON.parse(el.textContent ?? "{}"))
      .find((data) => data["@type"] === "FAQPage");
    expect(faqJsonLd.mainEntity).toHaveLength(9);
  });

  describe("comparing with a competitor", () => {
    const RIVAL: SiteCheckResult = {
      ...RESULT,
      url: "https://konkurens.hu",
      finalUrl: "https://konkurens.hu/",
      scores: { performance: 71, accessibility: 80, bestPractices: 100, seo: 91 },
      opportunities: [],
    };
    const COMPARISON = {
      summary: "Technikailag a konkurens oldala van jobb állapotban.\n\nA te oldalad lassabb.",
      verdict: "competitor" as const,
      ownStrengths: [{ title: "Jobb akadálymentesség", detail: "88 vs 80 pont." }],
      competitorStrengths: [{ title: "Gyorsabb betöltés", detail: "71 vs 42 pont." }],
      standing: {
        own: {
          total: 64.2,
          areas: { lighthouse: 79.3, seo: 50, privacy: 40, tech: 60, realUsers: null },
          fails: 4,
          warnings: 1,
        },
        competitor: {
          total: 88.6,
          areas: { lighthouse: 85.5, seo: 100, privacy: 90, tech: 80, realUsers: 100 },
          fails: 0,
          warnings: 2,
        },
      },
      compared: ["lighthouse", "seo", "privacy", "tech"] as const,
    };

    function compare(own: string, rival: string) {
      fireEvent.click(screen.getByRole("button", { name: /Összehasonlítás konkurenssel/ }));
      fireEvent.change(screen.getByLabelText("A te weboldalad"), { target: { value: own } });
      fireEvent.change(screen.getByLabelText("A konkurens weboldala"), {
        target: { value: rival },
      });
      fireEvent.submit(screen.getByRole("button", { name: /^Összehasonlítás$/ }).closest("form")!);
    }

    it("checks both sites, compares them and shows both reports", async () => {
      runSiteCheckWithRetry.mockImplementation((url: string) =>
        Promise.resolve(url === "pelda.hu" ? RESULT : RIVAL)
      );
      compareSiteChecks.mockResolvedValue(COMPARISON);
      await renderWithI18n(<Page />);

      compare("pelda.hu", "konkurens.hu");

      expect(await screen.findByText("pelda.hu vs. konkurens.hu · Mobil")).toBeInTheDocument();
      expect(runSiteCheckWithRetry).toHaveBeenCalledWith("pelda.hu", "mobile", "hu");
      expect(runSiteCheckWithRetry).toHaveBeenCalledWith("konkurens.hu", "mobile", "hu");
      expect(compareSiteChecks).toHaveBeenCalledWith(
        "https://pelda.hu",
        "https://konkurens.hu",
        "mobile",
        "hu"
      );
      expect(explainSiteCheck).not.toHaveBeenCalled();
      // The scoreboard marks the better score of each pair.
      const table = screen.getByRole("table", { name: /pontszámai egymás mellett/ });
      expect(table).toHaveTextContent("Teljesítmény4271");
      // The total over everything measured, once the server has it.
      expect(table).toHaveTextContent(/Összesített pontszám.*6489/);

      await openView(/AI-összehasonlítás/);
      expect(
        screen.getByText("Technikailag a konkurens oldala (konkurens.hu) van jobb állapotban")
      ).toBeInTheDocument();
      expect(screen.getByText("Miben jobb a te oldalad (pelda.hu)")).toBeInTheDocument();
      expect(screen.getByText("Gyorsabb betöltés")).toBeInTheDocument();
      // What the verdict is based on: every area, weighted; real-user data
      // was measured on one site only, so it doesn't count.
      expect(screen.getByText("Mire alapul a döntés")).toBeInTheDocument();
      const lighthouse = screen.getByRole("row", { name: /Lighthouse-pontszámok/ });
      expect(lighthouse).toHaveTextContent("56%");
      expect(lighthouse).toHaveTextContent(/7986$/);
      expect(screen.getByRole("row", { name: /Valós látogatói adatok/ })).toHaveTextContent(
        /nem számít bele–100/
      );

      await openTech();
      expect(screen.getByText("Megjelenítést gátló erőforrások")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: /Konkurens\s*konkurens\.hu/ }));
      expect(screen.queryByText("Megjelenítést gátló erőforrások")).toBeNull();
      // The quote is still about the visitor's own site.
      expect(screen.getByRole("link", { name: /Kérj ajánlatot/ })).toHaveAttribute(
        "href",
        "/hu/kapcsolat?site=https%3A%2F%2Fpelda.hu#ajanlatkeres"
      );
      expect(trackEvent).toHaveBeenCalledWith("site_check_run", {
        strategy: "mobile",
        result: "success",
        mode: "compare",
      });
    });

    it("says which site couldn't be loaded", async () => {
      runSiteCheckWithRetry.mockImplementation((url: string) =>
        url === "pelda.hu"
          ? Promise.resolve(RESULT)
          : Promise.reject(new SiteCheckFailure("unreachable"))
      );
      await renderWithI18n(<Page />);

      compare("pelda.hu", "nincs-ilyen.hu");

      expect(await screen.findByRole("alert")).toHaveTextContent(
        /^A konkurens oldalánál: Ezt az oldalt nem sikerült betölteni/
      );
      expect(compareSiteChecks).not.toHaveBeenCalled();
    });

    it("shows the measured verdict even when the AI wrote no text", async () => {
      runSiteCheckWithRetry.mockImplementation((url: string) =>
        Promise.resolve(url === "pelda.hu" ? RESULT : RIVAL)
      );
      compareSiteChecks.mockResolvedValue({
        ...COMPARISON,
        summary: null,
        ownStrengths: [],
        competitorStrengths: [],
      });
      await renderWithI18n(<Page />);

      compare("pelda.hu", "konkurens.hu");

      expect(await screen.findByText("Most nem sikerült")).toBeInTheDocument();
      await openView(/AI-összehasonlítás/);
      expect(
        screen.getByText("Technikailag a konkurens oldala (konkurens.hu) van jobb állapotban")
      ).toBeInTheDocument();
      expect(screen.getByText(/A részletes AI-szöveget most nem sikerült/)).toBeInTheDocument();
      expect(screen.getByText("Mire alapul a döntés")).toBeInTheDocument();
    });

    it("says so when no comparison could be written", async () => {
      runSiteCheckWithRetry.mockImplementation((url: string) =>
        Promise.resolve(url === "pelda.hu" ? RESULT : RIVAL)
      );
      compareSiteChecks.mockResolvedValue(null);
      await renderWithI18n(<Page />);

      compare("pelda.hu", "konkurens.hu");

      await openView(/AI-összehasonlítás/);
      expect(
        screen.getByText(/nem sikerült elkészíteni az AI-összehasonlítást/)
      ).toBeInTheDocument();
    });
  });
});
