import { resolve } from "path";

import vue from "@vitejs/plugin-vue";
import childProcess from "child_process";
import vueJsx from "@vitejs/plugin-vue-jsx";
import vuetify from "vite-plugin-vuetify";
import svgLoader from "vite-svg-loader";

import { normalizePath } from "vite";
import { defineConfig } from "electron-vite";
import { viteStaticCopy } from "vite-plugin-static-copy";
import { nodePolyfills } from "vite-plugin-node-polyfills";

import { stripInlineEventHandlers } from "./src/vite/strip-inline-event-handlers.ts";
import { assetsInlineLimit, svgoConfig } from "./src/vite/csp.ts";
import { dedupe } from "./src/vite/dedupe.ts";

const commitHash = childProcess.execSync("git rev-parse --short HEAD").toString().trim();

export default defineConfig({
    main: {
        envDir: "config",
        build: {
            outDir: "./dist/electron/vite/main",
            lib: {
                entry: ["src/electron/main/index.ts"]
            }
        }
    },
    preload: {
        envDir: "config",
        build: {
            outDir: "./dist/electron/vite/preload",
            lib: {
                entry: ["src/electron/preload/index.ts"]
            }
        }
    },
    renderer: {
        envDir: "../../config",
        root: "./src/webapp",
        build: {
            outDir: "./dist/electron/vite/renderer",
            emptyOutDir: true,
            assetsInlineLimit,
            rollupOptions: {
                input: resolve(import.meta.dirname, "src/webapp/index.html")
            }
        },
        resolve: {
            alias: {
                "@renderer": resolve("src/")
            },
            dedupe
        },
        define: {
            "import.meta.env.VITE_APP_VERSION": JSON.stringify(commitHash)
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
        css: {
            preprocessorOptions: {
                scss: {}
            }
        }
    }
});
