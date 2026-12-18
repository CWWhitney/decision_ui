import { resolve } from "path";

import childProcess from "child_process";
import vue from "@vitejs/plugin-vue";
import vueJsx from "@vitejs/plugin-vue-jsx";
import vuetify from "vite-plugin-vuetify";
import svgLoader from "vite-svg-loader";

import { defineConfig, normalizePath } from "vite";
import { viteStaticCopy } from "vite-plugin-static-copy";
import { nodePolyfills } from "vite-plugin-node-polyfills";
import { getCspHeaders } from "@decision-support-ui/common";

import { stripInlineEventHandlers } from "./src/vite/strip-inline-event-handlers.ts";
import { assetsInlineLimit, svgoConfig } from "./src/vite/csp.ts";
import { dedupe } from "./src/vite/dedupe.ts";

// import vueDevTools from "vite-plugin-vue-devtools";

const commitHash = childProcess.execSync("git rev-parse --short HEAD").toString().trim();
const cspHeaders = getCspHeaders("enforce");

export default defineConfig({
    root: "src/webapp/",
    envDir: "../../config",
    publicDir: "../../public",
    build: {
        outDir: "../../dist/webapp",
        emptyOutDir: true,
        chunkSizeWarningLimit: 8192,
        assetsInlineLimit
    },
    resolve: {
        dedupe
    },
    server: {
        headers: cspHeaders,
        proxy: {
            "/api": {
                target: "http://localhost:8080",
                secure: false,
                changeOrigin: true
            }
        }
    },
    preview: {
        headers: cspHeaders
    },
    plugins: [
        viteStaticCopy({
            targets: [
                {
                    src: normalizePath(resolve(import.meta.dirname, "../../documentation")),
                    dest: "static"
                }
            ],
            watch: {
                reloadPageOnChange: true
            }
        }),
        vue({
            // vue3-excel-editor uses inline event handlers, which are blocked by the Content Security Policy
            template: { compilerOptions: { nodeTransforms: [stripInlineEventHandlers("vue3-excel-editor")] } }
        }),
        svgLoader({ svgoConfig }),
        vueJsx(),
        nodePolyfills(),
        vuetify()
    ],
    define: {
        "import.meta.env.VITE_APP_VERSION": JSON.stringify(commitHash)
    }
});
