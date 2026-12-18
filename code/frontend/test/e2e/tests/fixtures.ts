import { expect, test as base } from "@playwright/test";

export { expect };

/**
 * Test fixture that fails any test whose page
 * - sends requests to other hosts than the app itself, or
 * - violates the Content Security Policy (which also blocks requests to other hosts before they are sent).
 *
 * The webapp and the desktop app need to work offline: fonts, icons and all other resources are bundled.
 */
export const test = base.extend({
    page: async ({ page, baseURL }, use) => {
        const appOrigin = new URL(baseURL!).origin;
        const externalRequests: string[] = [];
        page.on("request", request => {
            const url = new URL(request.url());
            if (["http:", "https:", "ws:", "wss:"].includes(url.protocol) && url.origin !== appOrigin) {
                externalRequests.push(request.url());
            }
        });

        const cspViolations: string[] = [];
        await page.exposeFunction("__reportCspViolation", (violation: string) => cspViolations.push(violation));
        await page.addInitScript(() => {
            document.addEventListener("securitypolicyviolation", event => {
                const report = (window as unknown as { __reportCspViolation: (v: string) => void })
                    .__reportCspViolation;
                report(
                    `${event.disposition} ${event.effectiveDirective}: ${event.blockedURI} (${event.sourceFile}:${event.lineNumber})`
                );
            });
        });

        await use(page);

        expect(externalRequests, "requests to external hosts").toEqual([]);
        expect(cspViolations, "content security policy violations").toEqual([]);
    }
});
