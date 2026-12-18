import { defineConfig, devices } from "@playwright/test";

const port = parseInt(process.env.E2E_PORT ?? "8099");

export default defineConfig({
    testDir: "./tests",
    outputDir: "./test-results",
    // R calculations take a few seconds each
    timeout: 60_000,
    expect: { timeout: 15_000 },
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    // the R backend runs one R process per calculation, limit the load on the machine
    workers: process.env.E2E_WORKERS ? parseInt(process.env.E2E_WORKERS) : 2,
    reporter: [["list"], ["html", { open: "never", outputFolder: "./playwright-report" }]],
    use: {
        baseURL: `http://127.0.0.1:${port}/`,
        viewport: { width: 1600, height: 900 },
        trace: "retain-on-failure",
        screenshot: "only-on-failure"
    },
    projects: [
        { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1600, height: 900 } } },
        { name: "firefox", use: { ...devices["Desktop Firefox"], viewport: { width: 1600, height: 900 } } }
    ],
    webServer: {
        command: "node server.mjs",
        url: `http://127.0.0.1:${port}/`,
        env: { E2E_PORT: String(port), DSUI_LOG_LEVEL: "WARN" },
        reuseExistingServer: false,
        timeout: 30_000
    }
});
