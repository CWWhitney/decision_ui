import * as path from "path";
import * as net from "net";

import { app, shell, BrowserWindow, ipcMain } from "electron";
import { electronApp, optimizer, is } from "@electron-toolkit/utils";

import { startServer } from "@decision-support-ui/server";

// the backend is only reachable from this computer, not from the network
const BACKEND_HOST = "127.0.0.1";

/**
 * Returns the url of the vite dev server for the renderer (development with hot module replacement), otherwise null.
 */
const getDevRendererUrl = (): URL | null => {
    return is.dev && process.env["ELECTRON_RENDERER_URL"] ? new URL(process.env["ELECTRON_RENDERER_URL"]) : null;
};

/**
 * Returns a random free port to be used for the node server.
 *
 * Create a temporary server socket with the port "0", indicating that
 * the operating system should choose a random free port and immediately
 * stops the socket again.
 *
 * @returns port number
 */
const findPort = async (): Promise<number> => {
    return new Promise<number>(resolve => {
        const srv = net.createServer();
        srv.listen(0, BACKEND_HOST, () => {
            const port = (srv.address() as net.AddressInfo).port;
            srv.close(() => {
                resolve(port);
            });
        });
    });
};

/**
 * Returns the file path to the sqlite database file (considering the operating system file system layout).
 *
 * On Windows: %APPDATA%\decision-support-ui\decision-support-ui.db
 * On Linux: $XDG_CONFIG_HOME/decision-support-ui/decision-support-ui.db
 * On Mac: ~/Library/Application Support/decision-support-ui/decision-support-ui.db
 *
 * See: https://www.electronjs.org/docs/latest/api/app#appgetpathname
 *
 * @returns the file path to the sqlite database file
 */
const getDatabasePath = () => {
    return path.join(app.getPath("userData"), "decision-support-ui.db");
};

/**
 * Returns the file path to the Rscript executable.
 *
 * On Windows (packaged): %APPDATA%\Local\Programs\decision-support-ui\resources\app.asar.unpacked\resources\R\bin\Rscript.exe
 * On Windows (development): <frontend package>\resources\R\bin\Rscript.exe
 * Otherwise: Rscript
 * @returns the filepath to the Rscript executable
 */
const getRscriptExecutablePath = () => {
    console.error(`__dirname is ${__dirname}`);
    console.error(`app.getPath('assets') is ${app.getPath("assets")}`);
    console.error(`process.resourcesPath is ${process.resourcesPath}`);
    if (process.platform == "win32") {
        if (!app.isPackaged) {
            // in development, the app path is the frontend package directory
            return path.join(app.getAppPath(), "resources/R/bin/Rscript.exe");
        }
        app.getAppPath();
        return path.join(app.getPath("assets"), "resources/app.asar.unpacked/resources/R/bin/Rscript.exe");
    }
    return "Rscript";
};

/**
 * Checks whether a URL may be handed to the operating system to be opened externally.
 *
 * Only http and https URLs are allowed, since `shell.openExternal` would otherwise also
 * open other protocols (e.g. file:, smb: or custom app protocols), which can be abused
 * to execute local programs.
 *
 * See: https://www.electronjs.org/docs/latest/tutorial/security#15-do-not-use-shellopenexternal-with-untrusted-content
 *
 * @param url the URL to check
 * @returns true if the URL is safe to be opened externally
 */
const isSafeExternalUrl = (url: string): boolean => {
    try {
        const { protocol } = new URL(url);
        return protocol === "http:" || protocol === "https:";
    } catch {
        return false;
    }
};

/**
 * Checks whether a URL points to the app itself, meaning it has the same origin as the page the window was loaded with.
 *
 * @param url the URL to check
 * @param rendererUrl the URL the window was loaded with
 * @returns true if the URL belongs to the app
 */
const isAppUrl = (url: string, rendererUrl: URL): boolean => {
    try {
        return new URL(url).origin === rendererUrl.origin;
    } catch {
        return false;
    }
};

/**
 * Create the electron window.
 *
 * @param backendPort the port for the backend REST api
 */
const createWindow = async (backendPort: number) => {
    // Create the browser window.
    const mainWindow = new BrowserWindow({
        width: 1600,
        height: 900,
        show: false,
        autoHideMenuBar: true,
        webPreferences: {
            preload: path.join(__dirname, "../preload/index.mjs"),
            sandbox: false
        }
    });

    ipcMain.handle("getBackendBaseURL", () => {
        return `http://${BACKEND_HOST}:${backendPort}`;
    });

    mainWindow.on("ready-to-show", () => {
        mainWindow.show();
    });

    // On Wayland, a hidden window is not painted, such that "ready-to-show" is never emitted.
    // Show the window once the page is loaded instead.
    mainWindow.webContents.once("did-finish-load", () => {
        if (!mainWindow.isVisible()) {
            mainWindow.show();
        }
    });

    mainWindow.webContents.setWindowOpenHandler(details => {
        if (isSafeExternalUrl(details.url)) {
            shell.openExternal(details.url).catch(err => {
                console.error(`failed to open external url ${details.url}`, err);
            });
        } else {
            console.warn(`refused to open external url with unsupported protocol: ${details.url}`);
        }
        return { action: "deny" };
    });

    // Load the vite dev server in development (hot module replacement), otherwise the webapp served by the backend,
    // such that the webapp and the REST api share the same origin (no cross-origin requests, content security policy)
    const rendererUrl = getDevRendererUrl() ?? new URL(`http://${BACKEND_HOST}:${backendPort}/`);

    // Prevent the window from navigating away from the app
    // See: https://www.electronjs.org/docs/latest/tutorial/security#13-disable-or-limit-navigation
    mainWindow.webContents.on("will-navigate", event => {
        if (isAppUrl(event.url, rendererUrl)) {
            return;
        }
        event.preventDefault();
        if (isSafeExternalUrl(event.url)) {
            shell.openExternal(event.url).catch(err => {
                console.error(`failed to open external url ${event.url}`, err);
            });
        } else {
            console.warn(`refused navigation to url: ${event.url}`);
        }
    });

    mainWindow.loadURL(rendererUrl.href);
};

/**
 * Run the electron app.
 */
const run = async () => {
    // simplify data directory to "decision-support-ui", which would otherwise default to "@decision-support-ui/frontend"
    app.setPath("userData", path.join(app.getPath("appData"), "decision-support-ui"));

    // start node server backend
    const backendPort = await findPort();
    const devRendererUrl = getDevRendererUrl();
    const cleanupServer = await startServer({
        port: backendPort,
        host: BACKEND_HOST,
        databasePath: getDatabasePath(),
        rScriptPath: getRscriptExecutablePath(),
        staticPath: path.join(__dirname, "../renderer"),
        // the vite dev server has a different origin than the backend
        corsOrigins: devRendererUrl ? [devRendererUrl.origin] : []
    });

    app.whenReady().then(() => {
        // Set app user model id for windows
        electronApp.setAppUserModelId("com.electron");

        // Default open or close DevTools by F12 in development
        // and ignore CommandOrControl + R in production.
        // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
        app.on("browser-window-created", (_, window) => {
            optimizer.watchWindowShortcuts(window);
        });

        createWindow(backendPort);

        app.on("activate", function () {
            // On macOS it's common to re-create a window in the app when the
            // dock icon is clicked and there are no other windows open.
            if (BrowserWindow.getAllWindows().length === 0) {
                createWindow(backendPort);
            }
        });
    });

    // Quit when all windows are closed, except on macOS. There, it's common
    // for applications and their menu bar to stay active until the user quits
    // explicitly with Cmd + Q.
    app.on("window-all-closed", () => {
        if (process.platform !== "darwin") {
            app.quit();
            cleanupServer();
        }
    });

    app.on("quit", () => {
        cleanupServer();
    });
};

run();
