import { expect, test } from "./fixtures";

import { clickMenu, clickWelcomeButton, navigateTo, openExampleModel, openWelcomePage } from "./helpers";

test.describe("Offline", () => {
    test("all pages work without access to other hosts", async ({ page, context, baseURL }) => {
        // block everything except the app itself (the fixture additionally fails the test on any such request)
        const appOrigin = new URL(baseURL!).origin;
        await context.route(
            url => url.protocol.startsWith("http") && url.origin !== appOrigin,
            route => route.abort()
        );

        await openWelcomePage(page);
        await clickWelcomeButton(page, "Getting Started");
        await expect(page).toHaveURL(/#\/help\/getting-started/);
        await expect(page.locator("img").first()).toBeVisible();

        await clickMenu(page, "Help", "Documentation");
        await openExampleModel(page, "Apple Agroforestry");
        for (const name of ["Metadata", "Editor", "Analyze", "Estimates", "R Backend"]) {
            await navigateTo(page, name);
            await expect(page.locator(".v-alert--type-error")).toHaveCount(0);
        }

        // all images are loaded
        const brokenImages = await page
            .locator("img")
            .evaluateAll(images =>
                images
                    .filter(i => !(i as HTMLImageElement).complete || (i as HTMLImageElement).naturalWidth == 0)
                    .map(i => (i as HTMLImageElement).src)
            );
        expect(brokenImages).toEqual([]);

        // the bundled fonts and icons are used
        const fonts = await page.evaluate(async () => {
            await document.fonts.ready;
            return [...document.fonts].filter(f => f.status == "loaded").map(f => f.family.replaceAll('"', ""));
        });
        expect(fonts).toContain("Roboto");
        expect(fonts).toContain("Material Design Icons");
    });
});
