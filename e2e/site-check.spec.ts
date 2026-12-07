import { expect, mockApi, test } from "./fixtures";

const RESULT = {
  url: "https://pelda.hu/",
  finalUrl: "https://pelda.hu/",
  strategy: "mobile",
  scores: { performance: 0.62, accessibility: 0.91, bestPractices: 0.96, seo: 0.83 },
  lab: [{ id: "largest-contentful-paint", title: "LCP", value: "3,9 s", score: 0.4 }],
  field: [],
  opportunities: [
    { id: "uses-optimized-images", title: "Képek optimalizálása", savingsMs: 1200, value: "" },
  ],
  seo: null,
  tech: [],
  accessibilityIssues: [],
};

const SUMMARY = {
  summary: "Az oldalad rendben van, de mobilon lassan tölt be.",
  actions: [
    {
      title: "Optimalizáld a képeket",
      why: "A nagy képek lassítják a betöltést.",
      how: "Használj WebP formátumot.",
      effort: "small",
      refs: ["perf.uses-optimized-images"],
    },
  ],
};

test("checks a site and shows the AI summary and the technical report", async ({ page }) => {
  const checked: unknown[] = [];
  await mockApi(page, "site-check/", (route) => {
    checked.push(route.request().postDataJSON());
    return { body: RESULT };
  });
  await mockApi(page, "site-check/explain/", { body: SUMMARY });
  await page.goto("/hu/weboldal-ellenorzes");

  await page.getByRole("textbox", { name: "A weboldal címe" }).fill("pelda.hu");
  await page.getByRole("button", { name: "Ellenőrzés" }).click();

  await expect(page.getByText("Kész a mérés. Hogyan nézed meg?")).toBeVisible();
  expect(checked).toHaveLength(1);
  expect(checked[0]).toMatchObject({ strategy: "mobile", lang: "hu" });

  await page.getByRole("button", { name: /Közérthető AI-összefoglaló/ }).click();
  await expect(page.getByText(SUMMARY.summary)).toBeVisible();
  await expect(page.getByText("Optimalizáld a képeket")).toBeVisible();

  await page.getByRole("button", { name: /Technikai riport/ }).click();
  await expect(page.getByText("Teljesítmény").first()).toBeVisible();
  await expect(page.getByText(SUMMARY.summary)).toBeHidden();
});

test("when the check is done, the three ways to view it are on screen", async ({ page }) => {
  // Slow, like a real check: the progress card is up for a while.
  const slowly = (body: unknown, ms: number) => async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    return { body };
  };
  await mockApi(page, "site-check/", slowly(RESULT, 4000));
  await mockApi(page, "site-check/explain/", slowly(SUMMARY, 3000));
  await page.goto("/hu/weboldal-ellenorzes");
  // Safari keeps no scroll anchor when content above the view changes size.
  await page.addStyleTag({ content: "* { overflow-anchor: none !important; }" });
  await page.getByRole("textbox", { name: "A weboldal címe" }).fill("pelda.hu");
  await page.getByRole("button", { name: "Ellenőrzés" }).click();

  const picker = page.getByText("Kész a mérés. Hogyan nézed meg?");
  await expect(picker).toBeVisible({ timeout: 15000 });
  // Wait for the smooth scroll to settle, then the buttons must be in view.
  await page.waitForTimeout(1500);
  await expect(picker).toBeInViewport();
  await expect(page.getByRole("button", { name: /Közérthető AI-összefoglaló/ })).toBeInViewport();
  await expect(page.getByRole("button", { name: /Technikai riport/ })).toBeInViewport();
});

test("explains an address that can't be checked", async ({ page }) => {
  await mockApi(page, "site-check/", { status: 422, body: { error: "unreachable" } });
  await page.goto("/hu/weboldal-ellenorzes");
  await page.getByRole("textbox", { name: "A weboldal címe" }).fill("nincs-ilyen-oldal.hu");
  await page.getByRole("button", { name: "Ellenőrzés" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
});
