import { expect, test } from "./fixtures";

import { clickMenu, getMinimalModel, register, startModelEditor, uploadModelFile, writeModelFile } from "./helpers";

test.describe("R Backend", () => {
    test("a model that makes R fail shows the R error dialog", async ({ page }, testInfo) => {
        // R rejects a positive truncated normal distribution whose range includes negative values
        const model = getMinimalModel();
        model.metadata.name = "R Failure";
        Object.assign(model.graph.nodes[0]!.function, { distribution: "posnorm", lower: -1, upper: 1 });

        await startModelEditor(page);
        await register(page);
        await uploadModelFile(page, writeModelFile(testInfo, "r-failure.json", model));

        await clickMenu(page, "Run", "Calculate Result Histogram");

        // the error shows up as soon as R stops, not only after the timeout of the R calculation
        const errorDialog = page.locator(".executionErrorDialog");
        await expect(errorDialog).toBeVisible({ timeout: 15_000 });
        await expect(errorDialog).toContainText("Rscript failed with non-zero exit code");
        await expect(errorDialog).toContainText("ci is not a subset of [lowerTrunc, upperTrunc]");
        await errorDialog.getByRole("button", { name: "Got it" }).click();
        await expect(errorDialog).toBeHidden();
    });
});
