/**
 * Content Security Policy (CSP) of the webapp.
 *
 * The policy is sent by the server (production) and by the vite dev and preview servers (development). It relies on
 * build settings of the frontend (see `code/frontend/src/vite`): fonts are not inlined as data: urls, svg images do
 * not contain style attributes, and inline event handlers of vue3-excel-editor are removed.
 */
export const CSP_DIRECTIVES = [
    "default-src 'none'",
    // tensorflow (Long.js) compiles a small WebAssembly module for 64-bit integer math
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self'",
    // vuetify injects the theme colors as <style> element at runtime
    "style-src-elem 'self' 'unsafe-inline'",
    "font-src 'self'",
    // vue3-excel-editor and the vuetify color picker use data: images in their css
    "img-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'"
];

export const CSP = CSP_DIRECTIVES.join("; ");

/**
 * How the policy is applied:
 * - `enforce`: violations are blocked
 * - `report-only`: violations are only reported (e.g. in the browser console), nothing is blocked
 * - `off`: no policy is sent
 */
export const CSP_MODES = ["enforce", "report-only", "off"] as const;

export type CspMode = (typeof CSP_MODES)[number];

export const isCspMode = (value: unknown): value is CspMode => {
    return CSP_MODES.includes(value as CspMode);
};

/**
 * Returns the HTTP response headers that apply the Content Security Policy in the given mode.
 */
export const getCspHeaders = (mode: CspMode): Record<string, string> => {
    switch (mode) {
        case "enforce":
            return { "Content-Security-Policy": CSP };
        case "report-only":
            return { "Content-Security-Policy-Report-Only": CSP };
        case "off":
            return {};
    }
};
