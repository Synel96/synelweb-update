import { readFileSync } from "node:fs";
import { test as base, expect, type Page, type Route } from "@playwright/test";

// Every request that leaves the local preview server is cut off (the live
// backend, Cloudinary images, analytics): the tests never depend on, or
// write to, anything real. A test answers the API calls it cares about with
// `mockApi`; page routes take precedence over this catch-all.
//
// Uncaught errors in the page fail the test.
export const test = base.extend({
  context: async ({ context, baseURL }, use) => {
    const origin = new URL(baseURL!).origin;
    await context.route("**/*", (route) =>
      route.request().url().startsWith(origin) ? route.fallback() : route.abort("blockedbyclient")
    );
    await use(context);
  },
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await use(page);
    expect(errors, "uncaught errors in the page").toEqual([]);
  },
});

export { expect };

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Accept",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

type Reply = { status?: number; body?: unknown };

// Answers POST/GET calls to `<backend>/api/<path>` (any backend host).
export async function mockApi(
  page: Page,
  path: string,
  reply: Reply | ((route: Route) => Reply | Promise<Reply>)
) {
  await page.route(`**/api/${path}`, async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    const { status = 200, body = {} } = typeof reply === "function" ? await reply(route) : reply;
    await route.fulfill({
      status,
      contentType: "application/json",
      headers: CORS,
      body: JSON.stringify(body),
    });
  });
}

// The site's own pages, from the sitemap the build generated.
export function sitemapPaths(): string[] {
  const xml = readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
}
