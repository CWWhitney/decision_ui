import { expect, test } from "./fixtures";

import {
    addToolbarNode,
    canvasIsDrawn,
    clickTab,
    dragNode,
    editorNodes,
    navigateTo,
    openNodeEditDialog,
    startModelEditor
} from "./helpers";

test.describe("Editing", () => {
    test("build a model from an estimate and a result node", async ({ page }) => {
        await startModelEditor(page);
        await expect(editorNodes(page)).toHaveCount(0);

        // add an estimate node ("Benefit") and a result node, both are placed in the center
        await addToolbarNode(page, "Benefit");
        await addToolbarNode(page, "Result");
        const estimateNode = editorNodes(page).filter({ hasText: "Benefit" });
        const resultNode = editorNodes(page).filter({ hasText: "Result" });
        await dragNode(page, resultNode, 0, 200);

        // the estimate node is valid with its default distribution
        let dialog = await openNodeEditDialog(page, estimateNode);
        await clickTab(page, "Function");
        const variable = await dialog.getByLabel("Variable Name").inputValue();
        await expect(dialog.getByText("Variable definition is valid!")).toBeVisible();
        await dialog.getByRole("button", { name: "Done" }).click();
        await expect(dialog).toBeHidden();

        // the result node needs an expression
        dialog = await openNodeEditDialog(page, resultNode);
        await clickTab(page, "Function");
        await expect(dialog.getByText("expression may not be empty")).toBeVisible();
        await dialog.locator(".cm-content").click();
        await page.keyboard.type(`${variable} * 2`);
        await expect(dialog.getByText("Variable definition is valid!")).toBeVisible();

        // the result node generates data
        await clickTab(page, "Data");
        const dataCanvas = ".nodeEditDialog .v-window-item--active canvas";
        await expect(page.locator(dataCanvas).first()).toBeVisible();
        await expect.poll(() => canvasIsDrawn(page, dataCanvas)).toBe(true);
        await dialog.getByRole("button", { name: "Done" }).click();
        await expect(dialog).toBeHidden();

        // an arrow is drawn automatically, because the result depends on the estimate
        await expect(page.locator(".vue-flow__edge")).toHaveCount(1);

        // the model can be analyzed
        await navigateTo(page, "Analyze");
        await expect(page.locator(".v-alert--type-error")).toHaveCount(0);
        await expect.poll(() => canvasIsDrawn(page, ".cardContainer canvas")).toBe(true);
    });
});
