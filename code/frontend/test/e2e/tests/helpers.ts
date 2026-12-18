import { writeFileSync } from "fs";

import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";
import * as common from "@decision-support-ui/common";

/**
 * Names of the example models, as listed in the "Open Model" dialog.
 */
export const EXAMPLE_MODELS = [
    "Minimal",
    "Multiple Results",
    "Operations",
    "Discount over 10 Years",
    "Apple Agroforestry",
    "Wildfire Example"
];

/**
 * Opens the welcome page, the starting point of every user.
 */
export const openWelcomePage = async (page: Page) => {
    await page.goto("/");
    await expect(page.getByText("Decision Support User Interface")).toBeVisible();
};

/**
 * Clicks a button on the welcome page ("Getting Started", "Examples", "Login" or "Model Editor").
 */
export const clickWelcomeButton = async (page: Page, name: string) => {
    await page.getByRole("link", { name }).or(page.getByRole("button", { name })).first().click();
};

/**
 * Starts like a user without a specific goal: welcome page, then "Model Editor".
 */
export const startModelEditor = async (page: Page) => {
    await openWelcomePage(page);
    await clickWelcomeButton(page, "Model Editor");
    await expect(page).toHaveURL(/#\/editor/);
};

/**
 * Navigates to a page via the navigation on the left ("Metadata", "Editor", "Analyze", "Estimates", "R Backend").
 */
export const navigateTo = async (page: Page, name: string) => {
    await page.locator(".v-navigation-drawer .v-list-item").filter({ hasText: name }).first().click();
};

/**
 * Selects a tab by its label, e.g. the tabs of the R backend card ("EVPI", "Code", "Data", ...).
 */
export const clickTab = async (page: Page, name: string) => {
    await page.getByRole("tab", { name, exact: true }).click();
};

/**
 * Clicks an entry of a menu in the top menu bar, e.g. clickMenu(page, "File", "Open...").
 */
export const clickMenu = async (page: Page, menu: string, item: string) => {
    await page.getByRole("button", { name: menu, exact: true }).click();
    await page.locator(".v-overlay--active .v-list-item").filter({ hasText: item }).first().click();
};

/**
 * The name of the current model shown in the top menu bar.
 */
export const modelName = (page: Page) => page.locator(".centerLabel .modelName");

/**
 * Opens the "Open Model" dialog via "File > Open...", discarding unsaved changes of the current model.
 */
export const openOpenModelDialog = async (page: Page) => {
    await clickMenu(page, "File", "Open...");
    const dialog = page.locator(".openModelDialog");
    const unsavedChanges = page.getByRole("button", { name: "Continue Without Saving" });
    await expect(dialog.or(unsavedChanges).first()).toBeVisible();
    if (await unsavedChanges.isVisible()) {
        await unsavedChanges.click();
    }
    await expect(dialog).toBeVisible();
    return dialog;
};

/**
 * Opens an example model via "File > Open... > From Example".
 */
export const openExampleModel = async (page: Page, name: string) => {
    const dialog = await openOpenModelDialog(page);
    await dialog.getByRole("tab", { name: "From Example" }).click();
    await dialog.locator(".v-list-item").filter({ hasText: name }).first().click();
    await expect(dialog).toBeHidden();
    await expect(modelName(page)).toHaveText(name);
};

let userCounter = 0;

/**
 * Returns credentials of a new user that is unique for each test run (usernames need to be alphanumeric).
 */
export const newUser = () => {
    userCounter += 1;
    const suffix = `${Date.now().toString(36)}${process.pid.toString(36)}${userCounter}`;
    return { username: `e2e${suffix}`, password: `e2e-password-${suffix}` };
};

/**
 * Fills the login dialog, which is opened via "Account > Login or Register" unless it is already open.
 */
const fillLoginDialog = async (page: Page, username: string, password: string) => {
    const dialog = page.locator(".loginDialog");
    if (!(await dialog.isVisible())) {
        await clickMenu(page, "Account", "Login or Register");
    }
    await dialog.locator("input[name=username]").fill(username);
    await dialog.locator("input[name=password]").fill(password);
    return dialog;
};

/**
 * Registers a new account, which also logs in.
 */
export const register = async (page: Page, user = newUser()) => {
    const dialog = await fillLoginDialog(page, user.username, user.password);
    await dialog.getByRole("button", { name: "Register New Account" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: user.username })).toBeVisible();
    return user;
};

/**
 * Logs in to an existing account.
 */
export const login = async (page: Page, user: { username: string; password: string }) => {
    const dialog = await fillLoginDialog(page, user.username, user.password);
    await dialog.getByRole("button", { name: "Login", exact: true }).click();
    return dialog;
};

/**
 * Returns whether a canvas (e.g. a chart.js diagram) contains any drawn pixels.
 */
export const canvasIsDrawn = (page: Page, selector: string) =>
    page
        .locator(selector)
        .first()
        .evaluate((canvas: HTMLCanvasElement) => {
            const data = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
            for (let i = 3; i < data.length; i += 4) {
                if (data[i] !== 0) {
                    return true;
                }
            }
            return false;
        });

// R calculations are limited to 30 seconds by the server (DSUI_R_MAX_RUNTIME), plus time to start R
export const R_TIMEOUT = 45_000;

/**
 * Waits until an R calculation shows its result, but fails immediately if R reports an error instead.
 */
export const expectRResult = async (page: Page, result: Locator) => {
    const errorDialog = page.locator(".executionErrorDialog");
    await expect(result.or(errorDialog).first()).toBeVisible({ timeout: R_TIMEOUT });
    await expect(errorDialog, "R execution error dialog").toBeHidden();
};

/**
 * Writes a model file to the output directory of the test and returns its path.
 */
export const writeModelFile = (testInfo: TestInfo, name: string, model: common.ModelFileState | object) => {
    const filepath = testInfo.outputPath(name);
    writeFileSync(filepath, JSON.stringify(model, null, 4));
    return filepath;
};

/**
 * Returns a copy of the "Minimal" example model (one estimate node and one result node).
 */
export const getMinimalModel = () => common.getMinimalExampleModelFile();

/**
 * Opens a model file via "File > Open... > From File On Computer".
 */
export const uploadModelFile = async (page: Page, filepath: string) => {
    const dialog = await openOpenModelDialog(page);
    await dialog.getByRole("tab", { name: "From File On Computer" }).click();
    const fileChooserPromise = page.waitForEvent("filechooser");
    await dialog.getByRole("button", { name: "Upload a File" }).click();
    await (await fileChooserPromise).setFiles(filepath);
    await expect(dialog).toBeHidden();
};

/**
 * The nodes of the model editor.
 */
export const editorNodes = (page: Page) => page.locator(".vue-flow__node");

/**
 * Adds a node by clicking its button in the editor toolbar ("Cost", "Benefit", "Risk", "Generic", "Result", ...).
 * The node is placed in the center of the editor.
 */
export const addToolbarNode = async (page: Page, name: string) => {
    const count = await editorNodes(page).count();
    await page.locator(".nodes").getByText(name, { exact: true }).click();
    await expect(editorNodes(page)).toHaveCount(count + 1);
};

/**
 * Moves a node of the editor by dragging it with the mouse.
 */
export const dragNode = async (page: Page, node: Locator, dx: number, dy: number) => {
    const box = (await node.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy, { steps: 10 });
    await page.mouse.up();
};

/**
 * Opens the node edit dialog by double clicking a node.
 */
export const openNodeEditDialog = async (page: Page, node: Locator) => {
    await node.dblclick();
    const dialog = page.locator(".nodeEditDialog");
    await expect(dialog).toBeVisible();
    return dialog;
};

/**
 * Histogram data as published by the `data-histogram` attribute of the histogram chart.
 * `bins` are the left bin edges, `counts` are the counts per variable and bin.
 */
export interface HistogramData {
    bins: number[];
    counts: number[][];
    labels: string[];
}

export const readHistogram = async (canvas: Locator): Promise<HistogramData> =>
    JSON.parse((await canvas.getAttribute("data-histogram")) ?? "null") as HistogramData;

/**
 * Approximates sample size, mean and standard deviation per variable from the bin centers of a histogram.
 */
export const histogramStatistics = (histogram: HistogramData) => {
    const binWidth = histogram.bins.length > 1 ? histogram.bins[1] - histogram.bins[0] : 0;
    return histogram.labels.map((label, variable) => {
        let n = 0;
        let sum = 0;
        let sumOfSquares = 0;
        histogram.counts[variable].forEach((count, bin) => {
            const x = histogram.bins[bin] + binWidth / 2;
            n += count;
            sum += count * x;
            sumOfSquares += count * x * x;
        });
        const mean = sum / n;
        const sd = Math.sqrt(Math.max(0, sumOfSquares / n - mean * mean));
        return { label, n, mean, sd, binWidth };
    });
};
