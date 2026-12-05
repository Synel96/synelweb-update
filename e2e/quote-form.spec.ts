import { expect, mockApi, test } from "./fixtures";

test("sends a quote request from the contact page", async ({ page }) => {
  const sent: Array<Record<string, unknown>> = [];
  await mockApi(page, "quote-requests/", (route) => {
    if (route.request().method() === "POST") sent.push(route.request().postDataJSON());
    return { status: 201, body: { id: 1 } };
  });
  await page.goto("/hu/kapcsolat#ajanlatkeres");

  const next = page.getByRole("button", { name: /Tovább/ });
  await next.click();
  await page.getByLabel("Név", { exact: true }).fill("Teszt Elek");
  await page.getByRole("textbox", { name: /^E-mail/ }).fill("teszt@pelda.hu");
  await next.click();
  await page.getByLabel("Pár mondat a projektről").fill("Egy egyszerű bemutatkozó oldal kellene.");
  await next.click();
  await page.getByRole("checkbox", { name: /adatkezelési tájékoztatót/ }).check();
  await page.getByRole("button", { name: /Kérj ajánlatot/ }).click();

  await expect(page.getByText("Köszönöm, megkaptam az ajánlatkérésed!")).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ name: "Teszt Elek", email: "teszt@pelda.hu" });
});

test("doesn't move on without a valid e-mail address", async ({ page }) => {
  await page.goto("/hu/kapcsolat#ajanlatkeres");
  const next = page.getByRole("button", { name: /Tovább/ });
  await next.click();
  await page.getByLabel("Név", { exact: true }).fill("Teszt Elek");
  await page.getByRole("textbox", { name: /^E-mail/ }).fill("nem-email");
  await next.click();
  await expect(page.getByText("Adj meg egy érvényes e-mail-címet.")).toBeVisible();
  await expect(page.getByLabel("Pár mondat a projektről")).toHaveCount(0);
});
