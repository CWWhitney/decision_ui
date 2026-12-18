import { readFileSync, writeFileSync } from "fs";

import type { Page } from "@playwright/test";
import * as common from "@decision-support-ui/common";

import { expect, test } from "./fixtures";
import { navigateTo, openExampleModel, startModelEditor } from "./helpers";

const downloadEstimates = async (page: Page, filepath: string) => {
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "download" }).click();
    await (await downloadPromise).saveAs(filepath);
    const rows = await common.parseEstimatesFromCSV(readFileSync(filepath, "utf-8"));
    // the csv parser returns all values as strings
    return rows.map(row => ({ ...row, lower: Number(row.lower), upper: Number(row.upper) }));
};

test.describe("Estimates", () => {
    test("CSV round trip: download, change, upload and download again", async ({ page }, testInfo) => {
        await startModelEditor(page);
        await openExampleModel(page, "Apple Agroforestry");
        await navigateTo(page, "Estimates");

        const original = await downloadEstimates(page, testInfo.outputPath("original.csv"));
        expect(original.length).toBeGreaterThan(1);

        // widen the range of the first estimate
        const changed = original.map((row, i) =>
            i == 0 ? { ...row, lower: row.lower - 1, upper: row.upper + 1 } : row
        );
        const changedFilepath = testInfo.outputPath("changed.csv");
        writeFileSync(changedFilepath, common.convertEstimatesToCSV(changed));

        const fileChooserPromise = page.waitForEvent("filechooser");
        await page.getByRole("button", { name: "upload" }).click();
        await (await fileChooserPromise).setFiles(changedFilepath);

        // the table shows the changed values and a new download contains them
        await expect(page.locator(".estimatesTable")).toContainText(String(changed[0]!.upper));
        const downloaded = await downloadEstimates(page, testInfo.outputPath("downloaded.csv"));
        expect(downloaded).toEqual(changed);
    });
});
