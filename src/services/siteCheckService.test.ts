import { afterEach, describe, expect, it, vi } from "vitest";
import {
  compareSiteChecks,
  explainSiteCheck,
  runSiteCheckWithRetry,
  SiteCheckFailure,
} from "./siteCheckService";

const SUMMARY = {
  summary: "Az oldal lassú.",
  actions: [
    { title: "Gyorsíts", why: "Elvesző ügyfelek.", effort: "medium", refs: ["tech.pageWeight"] },
  ],
};

function reply(status: number, body: unknown = {}) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("explainSiteCheck", () => {
  it("posts the check's identity and returns the summary", async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(200, SUMMARY));
    vi.stubGlobal("fetch", fetchMock);

    expect(await explainSiteCheck("https://pelda.hu", "mobile", "de")).toEqual(SUMMARY);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/site-check\/explain\/$/);
    expect(JSON.parse(init.body)).toEqual({
      url: "https://pelda.hu",
      strategy: "mobile",
      lang: "de",
    });
  });

  it("asks again every 2 seconds while the summary is being written", async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(reply(202))
      .mockResolvedValueOnce(reply(202))
      .mockResolvedValueOnce(reply(200, SUMMARY));
    vi.stubGlobal("fetch", fetchMock);

    const pending = explainSiteCheck("https://pelda.hu", "mobile", "hu");
    await vi.advanceTimersByTimeAsync(4000);

    expect(await pending).toEqual(SUMMARY);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("gives up after 3 retries", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue(reply(202));
    vi.stubGlobal("fetch", fetchMock);

    const pending = explainSiteCheck("https://pelda.hu", "mobile", "hu");
    await vi.advanceTimersByTimeAsync(10_000);

    expect(await pending).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("returns null without a summary, on errors and when the network fails", async () => {
    for (const outcome of [
      reply(200, { summary: null }),
      reply(404, { error: "expired" }),
      reply(429),
      reply(500),
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(outcome));
      expect(await explainSiteCheck("https://pelda.hu", "mobile", "hu")).toBeNull();
    }
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    expect(await explainSiteCheck("https://pelda.hu", "mobile", "hu")).toBeNull();
  });

  it("drops malformed actions", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        reply(200, {
          summary: "Rendben.",
          actions: [
            ...SUMMARY.actions,
            { title: "Nincs ref", why: "x", effort: "small", refs: [] },
            { title: "Rossz", why: "x", effort: "huge", refs: ["seo.title"] },
          ],
        })
      )
    );
    const summary = await explainSiteCheck("https://pelda.hu", "mobile", "hu");
    expect(summary?.actions.map((a) => a.title)).toEqual(["Gyorsíts"]);
  });

  it("keeps a known risk label and drops an unknown one", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        reply(200, {
          summary: "Rendben.",
          actions: [
            {
              title: "Impresszum",
              why: "x",
              effort: "small",
              risk: "legal",
              refs: ["privacy.imprint"],
            },
            {
              title: "Séma",
              why: "x",
              effort: "small",
              risk: "ranking",
              refs: ["seo.structuredData"],
            },
            { title: "Más", why: "x", effort: "small", risk: "doom", refs: ["seo.title"] },
          ],
        })
      )
    );
    const summary = await explainSiteCheck("https://pelda.hu", "mobile", "hu");
    expect(summary?.actions.map((a) => [a.title, a.risk])).toEqual([
      ["Impresszum", "legal"],
      ["Séma", "ranking"],
      ["Más", undefined],
    ]);
  });
});

describe("compareSiteChecks", () => {
  const COMPARISON = {
    summary: "A te oldalad jobb.",
    verdict: "own",
    ownStrengths: [
      { title: "Gyorsabb", detail: "1,2 s vs 4,1 s." },
      { title: "", detail: "x" },
    ],
    competitorStrengths: "nem lista",
  };

  it("posts both addresses and keeps only well-formed points", async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(200, COMPARISON));
    vi.stubGlobal("fetch", fetchMock);

    expect(
      await compareSiteChecks("https://pelda.hu", "https://konkurens.hu", "desktop", "hu")
    ).toEqual({
      summary: "A te oldalad jobb.",
      verdict: "own",
      ownStrengths: [{ title: "Gyorsabb", detail: "1,2 s vs 4,1 s." }],
      competitorStrengths: [],
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/site-check\/compare\/$/);
    expect(JSON.parse(init.body)).toEqual({
      url: "https://pelda.hu",
      competitor: "https://konkurens.hu",
      strategy: "desktop",
      lang: "hu",
    });
  });

  it("keeps the measured verdict and its breakdown when the AI wrote no text", async () => {
    const standing = {
      own: { total: 81.4, areas: { lighthouse: 90, seo: 75, tech: "x" }, fails: 1, warnings: 2 },
      competitor: { total: 70, areas: {}, fails: 3, warnings: 0 },
    };
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          reply(200, { summary: null, verdict: "own", standing, compared: ["lighthouse", "bogus"] })
        )
    );

    const parsed = await compareSiteChecks("a.hu", "b.hu", "mobile", "hu");
    expect(parsed?.summary).toBeNull();
    expect(parsed?.verdict).toBe("own");
    expect(parsed?.compared).toEqual(["lighthouse"]);
    expect(parsed?.standing?.own).toEqual({
      total: 81.4,
      areas: { lighthouse: 90, seo: 75, privacy: null, tech: null, realUsers: null },
      fails: 1,
      warnings: 2,
    });
  });

  it("returns null without a verdict or with an unknown one", async () => {
    for (const body of [{ summary: null }, { ...COMPARISON, verdict: "draw" }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(200, body)));
      expect(await compareSiteChecks("a.hu", "b.hu", "mobile", "hu")).toBeNull();
    }
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(404, { error: "expired" })));
    expect(await compareSiteChecks("a.hu", "b.hu", "mobile", "hu")).toBeNull();
  });
});

describe("runSiteCheckWithRetry", () => {
  it("tries once more when the server is busy", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(reply(503, { error: "busy" }))
      .mockResolvedValueOnce(reply(200, { url: "https://pelda.hu" }));
    vi.stubGlobal("fetch", fetchMock);

    expect(await runSiteCheckWithRetry("pelda.hu", "mobile", "hu", 0)).toEqual({
      url: "https://pelda.hu",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("doesn't retry other failures", async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(422, { error: "unreachable" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(runSiteCheckWithRetry("pelda.hu", "mobile", "hu", 0)).rejects.toEqual(
      new SiteCheckFailure("unreachable")
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
