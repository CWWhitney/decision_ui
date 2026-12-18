import { readFileSync } from "fs";

import { expect, test } from "@playwright/test";

import { clickMenu, modelName, openExampleModel, openOpenModelDialog, register, startModelEditor } from "./helpers";

test.describe("Saving and Loading", () => {
    test("save model to file and open it again", async ({ page, browser }, testInfo) => {
        await startModelEditor(page);
        await openExampleModel(page, "Apple Agroforestry");

        // save to file
        await clickMenu(page, "File", "Save As...");
        const saveDialog = page.locator(".saveModelDialog");
        await saveDialog.getByRole("tab", { name: "To File on Computer" }).click();
        await saveDialog.getByLabel("Model Name").fill("Saved Apple Model");
        const downloadPromise = page.waitForEvent("download");
        await saveDialog.getByRole("button", { name: "Download File" }).click();
        const download = await downloadPromise;
        const filepath = testInfo.outputPath(download.suggestedFilename());
        await download.saveAs(filepath);

        const modelFile = JSON.parse(readFileSync(filepath, "utf-8"));
        expect(modelFile.metadata.name).toBe("Saved Apple Model");
        expect(modelFile.graph.nodes.length).toBeGreaterThan(0);

        // open the file in a new browser session
        const context = await browser.newContext();
        const newPage = await context.newPage();
        await startModelEditor(newPage);
        const openDialog = await openOpenModelDialog(newPage);
        await openDialog.getByRole("tab", { name: "From File On Computer" }).click();
        const fileChooserPromise = newPage.waitForEvent("filechooser");
        await openDialog.getByRole("button", { name: "Upload a File" }).click();
        await (await fileChooserPromise).setFiles(filepath);
        await expect(openDialog).toBeHidden();
        await expect(modelName(newPage)).toHaveText("Saved Apple Model");
        await context.close();
    });

    test("save model to account and open it again", async ({ page }) => {
        await startModelEditor(page);
        await register(page);
        await openExampleModel(page, "Operations");

        // save to account
        await clickMenu(page, "File", "Save As...");
        const saveDialog = page.locator(".saveModelDialog");
        await saveDialog.getByRole("tab", { name: "To Account in Cloud" }).click();
        await saveDialog.getByLabel("Model Name").fill("Account Model");
        await saveDialog.getByRole("button", { name: "Save as New" }).click();
        await expect(page.getByText("Model saved successfully!")).toBeVisible();
        await expect(page.locator(".centerLabel .unsavedHint")).toHaveText("");

        // replace it with another model, then open the saved model from the account
        await openExampleModel(page, "Minimal");
        const openDialog = await openOpenModelDialog(page);
        await openDialog.getByRole("tab", { name: "From Account In Cloud" }).click();
        await openDialog.locator(".v-list-item").filter({ hasText: "Account Model" }).click();
        await expect(openDialog).toBeHidden();
        await expect(modelName(page)).toHaveText("Account Model");
    });
});
