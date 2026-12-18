/**
 * Build settings that keep the webapp compatible with a strict Content Security Policy.
 */

/**
 * Vite `build.assetsInlineLimit`: never inline fonts as `data:` URIs, such that `font-src 'self'` is sufficient.
 * Other assets use the default limit.
 */
export const assetsInlineLimit = (file: string): boolean | undefined => {
    return /\.(woff2?|ttf|otf|eot)$/.test(file) ? false : undefined;
};

/**
 * SVGO configuration for vite-svg-loader: SVGs are imported as Vue components, so inline `style` attributes would
 * violate `style-src`. Styles are converted to presentation attributes (e.g. `stop-color="..."`), remaining styles
 * are removed (e.g. Inkscape-specific `-inkscape-font-specification`, which browsers ignore).
 */
export const svgoConfig = {
    plugins: [
        "preset-default" as const,
        "convertStyleToAttrs" as const,
        { name: "removeAttrs" as const, params: { attrs: "style" } }
    ]
};
