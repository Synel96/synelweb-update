import { expect, sitemapPaths, test } from "./fixtures";

// Every page in the sitemap, on desktop and on a phone: it loads without
// errors, in the right language, with one main heading, and nothing sticks
// out sideways.
for (const path of sitemapPaths()) {
  test(`page ${path}`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status(), "HTTP status").toBe(200);

    const lang = path.match(/^\/(hu|en|de)(\/|$)/)?.[1] ?? "hu";
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page).toHaveTitle(/\S/);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow, "horizontal overflow (px)").toBeLessThanOrEqual(1);
  });
}
