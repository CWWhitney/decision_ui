import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";

import {
    canvasIsDrawn,
    clickMenu,
    clickTab,
    clickWelcomeButton,
    EXAMPLE_MODELS,
    expectRResult,
    histogramStatistics,
    modelName,
    navigateTo,
    openExampleModel,
    openWelcomePage,
    readHistogram,
    register
} from "./helpers";

/**
 * Opens an example model like a new user: welcome page, "Examples", then the example in the dialog.
 */
const openExampleFromWelcomePage = async (page: Page, example: string) => {
    await openWelcomePage(page);
    await clickWelcomeButton(page, "Examples");
    const dialog = page.locator(".openModelDialog");
    await dialog.locator(".v-list-item").filter({ hasText: example }).first().click();
    await expect(dialog).toBeHidden();
    await expect(modelName(page)).toHaveText(example);
};

test.describe("Example Models", () => {
    for (const example of EXAMPLE_MODELS) {
        test.describe(example, () => {
            test("result histogram is calculated in the browser", async ({ page }) => {
                const errors: string[] = [];
                page.on("pageerror", error => errors.push(error.message));

                await openExampleFromWelcomePage(page, example);
                await navigateTo(page, "Analyze");
                await expect(page).toHaveURL(/#\/analyze/);

                await expect(page.locator(".v-alert--type-error")).toHaveCount(0);
                await expect(page.locator(".cardContainer canvas").first()).toBeVisible();
                await expect.poll(() => canvasIsDrawn(page, ".cardContainer canvas")).toBe(true);
                expect(errors).toEqual([]);
            });

            test("R code is generated", async ({ page }) => {
                await openExampleFromWelcomePage(page, example);
                await navigateTo(page, "R Backend");

                await clickTab(page, "Result Histogram");
                await clickTab(page, "Code");
                const code = page.locator(".rCard .v-window-item--active .codeContainer pre");
                await expect(code).toContainText("library(decisionSupport)");
                await expect(code).toContainText("mcSimulation(");

                await clickTab(page, "EVPI");
                await expect(code).toContainText("multi_EVPI(");
            });

            test("result histogram is calculated with R", async ({ page }) => {
                await openWelcomePage(page);
                await clickWelcomeButton(page, "Login");
                await register(page);
                await openExampleModel(page, example);

                await clickMenu(page, "Run", "Calculate Result Histogram");
                await expect(page).toHaveURL(/#\/r\/histogram\/diagram/);
                await expectRResult(page, page.locator(".rCard .v-window-item--active canvas").first());
                await expect.poll(() => canvasIsDrawn(page, ".rCard .v-window-item--active canvas")).toBe(true);
                await expect(page.locator(".v-alert--type-error")).toHaveCount(0);
            });

            test("result histograms of the browser and R agree", async ({ page }) => {
                await openWelcomePage(page);
                await clickWelcomeButton(page, "Login");
                await register(page);
                await openExampleModel(page, example);

                await navigateTo(page, "Analyze");
                const browserCanvas = page.locator(".cardContainer canvas[data-histogram]").first();
                await expect(browserCanvas).toBeVisible();
                const browser = histogramStatistics(await readHistogram(browserCanvas));

                await clickMenu(page, "Run", "Calculate Result Histogram");
                const rCanvas = page.locator(".rCard .v-window-item--active canvas[data-histogram]").first();
                await expectRResult(page, rCanvas);
                const r = histogramStatistics(await readHistogram(rCanvas));

                // R labels the results with their variable names, the browser with their titles
                expect(r.map(s => s.label)).toEqual(browser.map(s => s.label.replaceAll(" ", "_")));
                for (const [index, b] of browser.entries()) {
                    const rStats = r[index];
                    expect(rStats.n, `${b.label}: number of samples`).toBe(b.n);
                    // both are random samples approximated by bin centers, so allow sampling noise and half a bin
                    const tolerance = 0.1 * b.sd + 0.5 * Math.max(b.binWidth, rStats.binWidth);
                    expect(Math.abs(rStats.mean - b.mean), `${b.label}: difference of the means`).toBeLessThanOrEqual(
                        tolerance
                    );
                    expect(
                        Math.abs(rStats.sd - b.sd),
                        `${b.label}: difference of the standard deviations`
                    ).toBeLessThanOrEqual(tolerance);
                }
            });

            test("EVPI is calculated with R", async ({ page }) => {
                await openWelcomePage(page);
                await clickWelcomeButton(page, "Login");
                await register(page);
                await openExampleModel(page, example);

                await clickMenu(page, "Run", "Calculate EVPI");
                await expect(page).toHaveURL(/#\/r\/evpi\/diagram/);
                await clickTab(page, "Data");
                await expectRResult(page, page.locator(".rCard .v-window-item--active table tbody tr").first());
                await expect(page.locator(".v-alert--type-error")).toHaveCount(0);
            });
        });
    }
});
