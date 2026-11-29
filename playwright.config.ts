import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    baseURL: process.env.MOTOKH_BASE_URL || "http://localhost:3000",
    launchOptions: process.env.MOTOKH_CHROME ? { executablePath: process.env.MOTOKH_CHROME } : {},
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  reporter: "list",
});
