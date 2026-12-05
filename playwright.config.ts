import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT || 4173);
const CI = Boolean(process.env.CI);

// End-to-end tests against the prerendered site (dist/client, built with
// `npm run build`), served the way Vercel serves it. The backend is never
// called: every test mocks the API answers it needs (see e2e/fixtures.ts).
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : undefined,
  reporter: CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    screenshot: "only-on-failure",
    locale: "hu-HU",
    timezoneId: "Europe/Budapest",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 860 } },
    },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "node scripts/preview-static.mjs",
    url: `http://localhost:${PORT}/hu/`,
    env: { PORT: String(PORT), HOST: "localhost" },
    reuseExistingServer: !CI,
    timeout: 30_000,
  },
});
