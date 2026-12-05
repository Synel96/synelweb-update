import { afterEach, describe, expect, it, vi } from "vitest";
import { askSyna } from "./assistantService";

const QUESTION = [{ role: "user" as const, text: "Szia" }];

function respond(status: number, body: unknown) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));
}

describe("askSyna", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("returns the reply and its next step", async () => {
    respond(200, { reply: " Szia! ", cta: "quote" });
    await expect(askSyna(QUESTION, "hu")).resolves.toEqual({
      kind: "reply",
      reply: "Szia!",
      cta: "quote",
      declined: false,
    });
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(String(url)).toMatch(/\/api\/assistant\/chat\/$/);
    expect(JSON.parse(String(init?.body))).toEqual({ lang: "hu", messages: QUESTION });
  });

  it("says when she turned the question down", async () => {
    respond(200, { reply: "Ebben nem segíthetek.", cta: "none", declined: true });
    await expect(askSyna(QUESTION, "hu")).resolves.toMatchObject({ declined: true });
  });

  it("treats an unknown next step as none", async () => {
    respond(200, { reply: "Szia!", cta: "buy" });
    await expect(askSyna(QUESTION, "hu")).resolves.toMatchObject({ cta: "none" });
  });

  it("tells the failures apart", async () => {
    respond(200, { reply: null });
    await expect(askSyna(QUESTION, "hu")).resolves.toEqual({ kind: "failed" });
    respond(429, {});
    await expect(askSyna(QUESTION, "hu")).resolves.toEqual({ kind: "busy" });
    respond(400, { error: "too_long" });
    await expect(askSyna(QUESTION, "hu")).resolves.toEqual({ kind: "tooLong" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(askSyna(QUESTION, "hu")).resolves.toEqual({ kind: "failed" });
  });
});
