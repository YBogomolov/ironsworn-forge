import { defineConfig, devices } from "@playwright/test"

const PORT = 4173
const isCI = process.env["CI"] !== undefined

/** The tests use the production build. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: 3,
  timeout: 15_000,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  // The runners of GitHub have Google Chrome. A local run uses the Chromium of Playwright, because
  // hidden copies of the installed Chrome prevent its normal start on macOS.
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    ...(isCI ? { channel: "chrome" } : {}),
    actionTimeout: 4000,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1500, height: 1000 } } },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 } },
      testMatch: "layout.spec.ts",
    },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !isCI,
  },
})
