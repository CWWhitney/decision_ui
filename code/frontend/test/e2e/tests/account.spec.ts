import { expect, test } from "@playwright/test";

import { clickMenu, clickWelcomeButton, login, newUser, openWelcomePage, register, startModelEditor } from "./helpers";

test.describe("Account", () => {
    test("register via welcome page, logout and login again", async ({ page }) => {
        await openWelcomePage(page);
        await clickWelcomeButton(page, "Login");
        await expect(page.locator(".loginDialog")).toBeVisible();

        const user = await register(page);
        await expect(page.getByText("Successfully registered new account!")).toBeVisible();

        await clickMenu(page, user.username, "Logout");
        await expect(page.getByRole("button", { name: "Account", exact: true })).toBeVisible();

        const dialog = await login(page, user);
        await expect(dialog).toBeHidden();
        await expect(page.getByRole("button", { name: user.username })).toBeVisible();
    });

    test("login with wrong password is rejected", async ({ page }) => {
        await startModelEditor(page);

        const user = await register(page);
        await clickMenu(page, user.username, "Logout");

        const dialog = await login(page, { username: user.username, password: "wrong-password" });
        await expect(dialog.getByText("wrong credentials")).toBeVisible();
        await expect(page.getByRole("button", { name: "Account", exact: true })).toBeVisible();
    });

    test("registering an existing username is rejected", async ({ page }) => {
        await startModelEditor(page);

        const user = await register(page);
        await clickMenu(page, user.username, "Logout");

        await clickMenu(page, "Account", "Login or Register");
        const dialog = page.locator(".loginDialog");
        await dialog.locator("input[name=username]").fill(user.username);
        await dialog.locator("input[name=password]").fill(newUser().password);
        await dialog.getByRole("button", { name: "Register New Account" }).click();
        await expect(dialog).toBeVisible();
        await expect(page.getByRole("button", { name: "Account", exact: true })).toBeVisible();
    });
});
