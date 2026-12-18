import fs from "node:fs";
import path from "node:path";

/**
 * Packages that are loaded at runtime by the electron main and preload process (not bundled by vite).
 * Everything else listed in `dependencies` is only used by the renderer, which vite already bundles into
 * `dist/electron/vite/renderer`, so these packages do not need to be shipped again in `node_modules`.
 */
const MAIN_PROCESS_PACKAGES = ["@decision-support-ui/server", "@electron-toolkit/utils", "@electron-toolkit/preload"];

const projectDir = import.meta.dirname;

/**
 * Resolves a package directory like node does, by searching `node_modules` directories upwards from `fromDir`.
 * Symlinks (e.g. `file:` dependencies) are resolved, such that their own `node_modules` are searched as well.
 */
const findPackageDir = (name, fromDir) => {
    for (let dir = fromDir; ; dir = path.dirname(dir)) {
        const candidate = path.join(dir, "node_modules", name);
        if (fs.existsSync(path.join(candidate, "package.json"))) {
            return fs.realpathSync(candidate);
        }
        if (path.dirname(dir) === dir) {
            return null;
        }
    }
};

/**
 * Returns the names of all packages that are transitively required by the given packages.
 */
const collectPackageNames = (roots) => {
    const names = new Set();
    const visited = new Set();
    const queue = roots.map((name) => ({ name, fromDir: projectDir }));
    while (queue.length > 0) {
        const { name, fromDir } = queue.pop();
        const dir = findPackageDir(name, fromDir);
        if (dir === null) {
            // optional or peer dependency that is not installed
            continue;
        }
        names.add(name);
        if (visited.has(dir)) {
            continue;
        }
        visited.add(dir);
        const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
        const dependencies = { ...pkg.dependencies, ...pkg.optionalDependencies, ...pkg.peerDependencies };
        for (const dependency of Object.keys(dependencies)) {
            queue.push({ name: dependency, fromDir: dir });
        }
    }
    return names;
};

const projectPackage = JSON.parse(fs.readFileSync(path.join(projectDir, "package.json"), "utf8"));
const allPackages = collectPackageNames(Object.keys(projectPackage.dependencies ?? {}));
const runtimePackages = collectPackageNames(MAIN_PROCESS_PACKAGES);
const rendererOnlyPackages = [...allPackages].filter((name) => !runtimePackages.has(name)).sort();

console.log(
    `  • electron-builder.config.js: excluding ${rendererOnlyPackages.length} renderer-only packages, ` +
        `keeping ${runtimePackages.size} main process packages`
);

/**
 * @type {import("electron-builder").Configuration}
 */
export default {
    appId: "de.uni-bonn.inres",
    productName: "Decision Support UI",
    directories: {
        output: "dist/electron/builder",
        buildResources: "resources/build"
    },
    files: [
        "!**/.vscode/*",
        "!src/*",
        "!bin/*",
        "!config/*",
        "!test/*",
        "!.editorconfig",
        "!.gitignore",
        "!.postcssrc.js",
        "!.prettierrc",
        "!electron.vite.config.ts",
        "!electron-builder.config.js",
        "!eslint.config.js",
        "!README.md",
        "!{tsconfig.json,tsconfig.node.json,tsconfig.app.json}",
        "!vite.config.ts",
        "!resources/download",
        "!dist/webapp/**",
        "!**/*.map",
        "!**/@tensorflow/tfjs/dist/miniprogram/**",
        ...rendererOnlyPackages.map((name) => `!node_modules/${name}{,/**}`)
    ],
    electronLanguages: ["en-US", "de"],
    asarUnpack: ["resources/**"],
    win: {
        executableName: "decision-support-ui",
        icon: "public/favicon.ico"
    },
    nsis: {
        artifactName: "decision-support-ui-v${version}-setup.${ext}",
        shortcutName: "${productName}",
        oneClick: false,
        perMachine: false,
        allowToChangeInstallationDirectory: true,
        uninstallDisplayName: "${productName}",
        createDesktopShortcut: "always",
        createStartMenuShortcut: true,
        runAfterFinish: false,
        installerIcon: "public/favicon.ico"
    },
    mac: {
        entitlementsInherit: "build/entitlements.mac.plist",
        extendInfo: [
            { NSCameraUsageDescription: "Application requests access to the device's camera." },
            { NSMicrophoneUsageDescription: "Application requests access to the device's microphone." },
            { NSDocumentsFolderUsageDescription: "Application requests access to the user's Documents folder." },
            { NSDownloadsFolderUsageDescription: "Application requests access to the user's Downloads folder." }
        ],
        notarize: false
    },
    dmg: {
        artifactName: "decision-support-ui-v${version}.${ext}"
    },
    linux: {
        target: ["AppImage"],
        maintainer: "electronjs.org",
        category: "Utility",
        executableName: "decision-support-ui"
    },
    appImage: {
        artifactName: "decision-support-ui-v${version}.${ext}"
    },
    npmRebuild: false,
    electronDownload: {
        mirror: "https://npmmirror.com/mirrors/electron/"
    }
};
