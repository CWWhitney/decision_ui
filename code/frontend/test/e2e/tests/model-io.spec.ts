import { readFileSync } from "fs";

import { expect, test } from "./fixtures";

import {
    addToolbarNode,
    clickMenu,
    editorNodes,
    getMinimalModel,
    modelName,
    openExampleModel,
    openOpenModelDialog,
    register,
    startModelEditor,
    uploadModelFile,
    writeModelFile
} from "./helpers";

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

    test("opening an invalid model file shows the validation error", async ({ page }, testInfo) => {
        // typo in the property "type" of the function of the result node
        const model = getMinimalModel();
        const { type, ...resultFunction } = model.graph.nodes[1]!.function;
        const invalidModel = {
            ...model,
            graph: {
                ...model.graph,
                nodes: [model.graph.nodes[0], { ...model.graph.nodes[1], function: { ...resultFunction, types: type } }]
            }
        };

        await startModelEditor(page);
        await openExampleModel(page, "Operations");
        await uploadModelFile(page, writeModelFile(testInfo, "invalid.json", invalidModel));

        const errorDialog = page.locator(".errorDialog");
        await expect(errorDialog).toContainText("Error: Invalid Model File");
        await expect(errorDialog).toContainText(
            "The required property `type` is missing at `#/graph/nodes/1/function`"
        );
        await errorDialog.getByRole("button", { name: "Got it" }).click();
        await expect(errorDialog).toBeHidden();

        // the current model is kept
        await expect(modelName(page)).toHaveText("Operations");
    });

    test("a page reload keeps the model and its unsaved changes", async ({ page }) => {
        await startModelEditor(page);
        await openExampleModel(page, "Operations");
        await addToolbarNode(page, "Cost");
        const nodes = await editorNodes(page).allInnerTexts();
        await expect(page.locator(".centerLabel .unsavedHint")).toHaveText("(unsaved)");

        await page.reload();

        await expect(modelName(page)).toHaveText("Operations");
        await expect(editorNodes(page)).toHaveText(nodes);
        await expect(page.locator(".centerLabel .unsavedHint")).toHaveText("(unsaved)");
        await clickMenu(page, "File", "Open...");
        await expect(page.locator(".unsavedModelDialog")).toBeVisible();
    });

    test("save and continue in the unsaved changes dialog", async ({ page }) => {
        await startModelEditor(page);
        await register(page);
        await openExampleModel(page, "Minimal");

        // save to account
        await clickMenu(page, "File", "Save As...");
        const saveDialog = page.locator(".saveModelDialog");
        await saveDialog.getByRole("tab", { name: "To Account in Cloud" }).click();
        await saveDialog.getByLabel("Model Name").fill("Changed Model");
        await saveDialog.getByRole("button", { name: "Save as New" }).click();
        await expect(saveDialog).toBeHidden();
        await expect(page.locator(".centerLabel .unsavedHint")).toHaveText("");

        // a saved model stays saved after a reload
        await page.reload();
        await expect(modelName(page)).toHaveText("Changed Model");
        await expect(page.locator(".centerLabel .unsavedHint")).toHaveText("");

        // change the model
        await addToolbarNode(page, "Cost");
        const nodes = await editorNodes(page).allInnerTexts();
        await expect(page.locator(".centerLabel .unsavedHint")).toHaveText("(unsaved)");

        // opening another model asks to save the changes first
        await clickMenu(page, "File", "Open...");
        await page.getByRole("button", { name: "Save and Continue" }).click();
        await expect(page.getByText("Model saved successfully!").last()).toBeVisible();
        const openDialog = page.locator(".openModelDialog");
        await expect(openDialog).toBeVisible();
        await expect(page.locator(".centerLabel .unsavedHint")).toHaveText("");

        // the saved model contains the changes
        await openDialog.getByRole("tab", { name: "From Account In Cloud" }).click();
        await openDialog.locator(".v-list-item").filter({ hasText: "Changed Model" }).click();
        await expect(openDialog).toBeHidden();
        await expect(editorNodes(page)).toHaveText(nodes);
    });
});
