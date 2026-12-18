import { expect, test, type Page } from "@playwright/test";

import {
    canvasIsDrawn,
    clickMenu,
    clickTab,
    clickWelcomeButton,
    EXAMPLE_MODELS,
    modelName,
    navigateTo,
    openExampleModel,
    openWelcomePage,
    register
} from "./helpers";

// R calculations are limited to 30 seconds by the server (DSUI_R_MAX_RUNTIME), plus time to start R
const R_TIMEOUT = 45_000;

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
                await expect(page.locator(".rCard .v-window-item--active canvas").first()).toBeVisible({
                    timeout: R_TIMEOUT
                });
                await expect.poll(() => canvasIsDrawn(page, ".rCard .v-window-item--active canvas")).toBe(true);
                await expect(page.locator(".v-alert--type-error")).toHaveCount(0);
            });

            test("EVPI is calculated with R", async ({ page }) => {
                await openWelcomePage(page);
                await clickWelcomeButton(page, "Login");
                await register(page);
                await openExampleModel(page, example);

                await clickMenu(page, "Run", "Calculate EVPI");
                await expect(page).toHaveURL(/#\/r\/evpi\/diagram/);
                await clickTab(page, "Data");
                await expect(page.locator(".rCard .v-window-item--active table tbody tr").first()).toBeVisible({
                    timeout: R_TIMEOUT
                });
                await expect(page.locator(".v-alert--type-error")).toHaveCount(0);
            });
        });
    }
});
