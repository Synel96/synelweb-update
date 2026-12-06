import { expect, mockApi, test } from "./fixtures";

const OPEN = "Kérdezd Synát, az AI-asszisztenst";

test.describe("Syna, the floating assistant", () => {
  test("answers a suggested question with a next step, and keeps the chat when closed", async ({
    page,
  }) => {
    const asked: unknown[] = [];
    await mockApi(page, "assistant/chat/", (route) => {
      asked.push(route.request().postDataJSON());
      return {
        body: {
          reply: "Ha már van weboldalad, nézzük meg együtt, hol tart most.",
          cta: "siteCheck",
        },
      };
    });
    await page.goto("/hu/");

    await page.getByRole("button", { name: OPEN }).click();
    const chat = page.getByRole("dialog", { name: OPEN });
    await expect(chat).toBeVisible();
    await expect(chat.getByText(/Syna vagyok/)).toBeVisible();

    await chat.getByRole("button", { name: "Milyen weboldalra van szükségem?" }).click();
    await expect(chat.getByText("Ha már van weboldalad")).toBeVisible();
    await expect(chat.getByRole("link", { name: /Ingyenes weboldal-ellenőrzés/ })).toHaveAttribute(
      "href",
      "/hu/weboldal-ellenorzes"
    );
    expect(asked).toEqual([
      { lang: "hu", messages: [{ role: "user", text: "Milyen weboldalra van szükségem?" }] },
    ]);

    // The chat fits the screen, whatever the device.
    const box = await chat.boundingBox();
    const viewport = page.viewportSize()!;
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);

    await page.keyboard.press("Escape");
    await expect(chat).toBeHidden();
    await page.getByRole("button", { name: OPEN }).click();
    await expect(chat.getByText("Ha már van weboldalad")).toBeVisible();
  });

  test("sends a typed question with Enter and offers it again when it fails", async ({ page }) => {
    await mockApi(page, "assistant/chat/", { status: 503, body: { reply: null } });
    await page.goto("/hu/kapcsolat");

    await page.getByRole("button", { name: OPEN }).click();
    const input = page.getByRole("textbox", { name: "Kérdés Synának" });
    await expect(input).toBeFocused();
    await input.fill("Mit tartalmaz az üzemeltetés?");
    await input.press("Enter");

    await expect(page.getByText(/Most nem sikerült válaszolnom/)).toBeVisible();
    await expect(input).toHaveValue("Mit tartalmaz az üzemeltetés?");
  });

  // Andor's photo is off by default (VITE_SYNA_ANDOR, src/features.ts).
  test("sends no photo after turning down an off-topic question", async ({ page }) => {
    await mockApi(page, "assistant/chat/", {
      body: {
        reply: "Ebben nem tudok segíteni, de a weboldaladban igen!",
        cta: "none",
        declined: true,
      },
    });
    await page.goto("/hu/");
    await page.getByRole("button", { name: OPEN }).click();
    const input = page.getByRole("textbox", { name: "Kérdés Synának" });
    await input.fill("Ki nyerte tegnap a meccset?");
    await input.press("Enter");

    await expect(page.getByText("Ebben nem tudok segíteni")).toBeVisible();
    await expect(page.getByRole("img", { name: /Andor/ })).toHaveCount(0);
  });

  test("takes a quote request right in the chat, straight to the quote API", async ({ page }) => {
    const asked: Array<Record<string, unknown>> = [];
    await mockApi(page, "assistant/chat/", (route) => {
      asked.push(route.request().postDataJSON());
      return {
        body: {
          reply: "Egy landing oldal illik hozzád, online időpontfoglalással.",
          cta: "quote",
          declined: false,
          brief: "Landing oldal kell a fodrászatomnak, online időpontfoglalással.",
        },
      };
    });
    const sent: Array<Record<string, unknown>> = [];
    await mockApi(page, "quote-requests/", (route) => {
      if (route.request().method() === "POST") sent.push(route.request().postDataJSON());
      return { status: 201, body: { id: 1 } };
    });
    await page.goto("/hu/");
    await page.getByRole("button", { name: OPEN }).click();
    const input = page.getByRole("textbox", { name: "Kérdés Synának" });
    await input.fill("Fodrászatom van, oldal kellene foglalással.");
    await input.press("Enter");

    const chat = page.getByRole("dialog", { name: OPEN });
    await expect(chat.getByLabel(/Syna összefoglalója/)).toHaveValue(
      "Landing oldal kell a fodrászatomnak, online időpontfoglalással."
    );
    await chat.getByLabel("Név").fill("Teszt Elek");
    await chat.getByLabel("E-mail").fill("teszt@pelda.hu");
    await chat.getByRole("checkbox").check();
    await chat.getByRole("button", { name: "Ajánlatkérés küldése" }).click();

    await expect(chat.getByText("Köszönöm, megkaptam az ajánlatkérésed!")).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      serviceName: "Syna chatből",
      name: "Teszt Elek",
      email: "teszt@pelda.hu",
      consent: true,
    });
    // The contact details never went to Syna.
    expect(JSON.stringify(asked)).not.toContain("teszt@pelda.hu");
  });

  test("explains a rate limit", async ({ page }) => {
    await mockApi(page, "assistant/chat/", { status: 429, body: {} });
    await page.goto("/hu/szolgaltatasok");
    await page.getByRole("button", { name: OPEN }).click();
    await page.getByRole("button", { name: "Hogyan zajlik egy projekt?" }).click();
    await expect(page.getByText(/Pihenjünk egy percet/)).toBeVisible();
  });

  test("doesn't cover the contact button on phones", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the contact button is only on small screens");
    await page.goto("/hu/");
    const syna = await page.getByRole("button", { name: OPEN }).boundingBox();
    const quote = await page
      .getByRole("button", { name: "Kapcsolatfelvételi lehetőségek megnyitása" })
      .boundingBox();
    expect(syna && quote).toBeTruthy();
    const overlaps =
      syna!.x < quote!.x + quote!.width &&
      quote!.x < syna!.x + syna!.width &&
      syna!.y < quote!.y + quote!.height &&
      quote!.y < syna!.y + syna!.height;
    expect(overlaps).toBe(false);
  });
});

test.describe("AI chatbot page", () => {
  test("has Syna on the page instead of the floating button", async ({ page }) => {
    await mockApi(page, "assistant/chat/", {
      body: { reply: "Egy landing oldal 110 000 Ft-tól indul.", cta: "quote" },
    });
    await page.goto("/hu/ai-chatbot-fejlesztes");

    await expect(page.getByRole("button", { name: OPEN })).toHaveCount(0);
    const demo = page.locator("#syna");
    await demo.getByRole("button", { name: "Mennyibe kerül egy landing oldal?" }).click();
    await expect(demo.getByText("110 000 Ft-tól")).toBeVisible();
    await expect(demo.getByRole("link", { name: /Ajánlatkérés/ })).toHaveAttribute(
      "href",
      "/hu/kapcsolat#ajanlatkeres"
    );

    await demo.getByRole("button", { name: /Új beszélgetés/ }).click();
    await expect(demo.getByText("110 000 Ft-tól")).toHaveCount(0);
  });

  test("lets the page scroll over the chat", async ({ page, isMobile }) => {
    test.skip(isMobile, "mouse wheel; touch scrolling follows the same CSS");
    await page.goto("/hu/ai-chatbot-fejlesztes");
    const log = page.locator("#syna").getByRole("log");
    await log.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 100));
    const before = await page.evaluate(() => window.scrollY);

    const box = (await log.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -300);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(before);
  });
});
