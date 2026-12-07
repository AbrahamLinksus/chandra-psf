import { existsSync, readFileSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Fresh clones have no env file; fall back to the public demo values in the example file.
function exampleEnv(): Record<string, string> {
  if (existsSync(".env") || existsSync(".env.local") || !existsSync(".env.example")) return {};
  const out: Record<string, string> = {};
  for (const line of readFileSync(".env.example", "utf8").split(/\r?\n/)) {
    const i = line.indexOf("=");
    if (i > 0 && !line.startsWith("#")) out[line.slice(0, i)] = line.slice(i + 1);
  }
  return out;
}

const port = process.env["PORT"] ?? "8000";
// One PGlite dir per port, shared by globalSetup (fresh + migrate + init) and the webServer.
process.env["DATABASE_URL"] = `pglite:./.pglite-e2e-${port}`;
process.env["DATABASE_URL_UNPOOLED"] = "";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  outputDir: "test-results",
  // One next server + single-threaded PGlite: cap parallelism (override with E2E_WORKERS).
  workers: Number(process.env["E2E_WORKERS"] ?? 4),
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [
    { name: "mobile-360", use: { ...devices["Pixel 5"], viewport: { width: 360, height: 780 } } },
    {
      name: "desktop-1440",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: `pnpm exec next start -p ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: true,
    env: {
      ...exampleEnv(),
      PUBLIC_FLOOD_LIMIT_OVERRIDE: process.env["PUBLIC_FLOOD_LIMIT_OVERRIDE"] ?? "100000",
      ...(process.env as Record<string, string>),
    },
    timeout: 60_000,
  },
});
