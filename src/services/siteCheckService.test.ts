import { afterEach, describe, expect, it, vi } from "vitest";
import { explainSiteCheck } from "./siteCheckService";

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
