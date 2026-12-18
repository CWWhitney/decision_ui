/**
 * Starts the node server (REST api, R backend and webapp) for the end-to-end tests.
 *
 * Uses a temporary database that is removed when the server stops, such that tests never touch the development
 * database. Requires a build of common, server and webapp (bin/build.sh).
 */
import { existsSync, mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { dirname, join, resolve } from "path";
import { fileURLToPath, pathToFileURL } from "url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const serverModule = join(root, "server/build/src/server.js");
const webapp = join(root, "frontend/dist/webapp/index.html");

for (const file of [serverModule, webapp]) {
    if (!existsSync(file)) {
        console.error(`missing build output ${file}, run "npm run build-app" first`);
        process.exit(1);
    }
}

const directory = mkdtempSync(join(tmpdir(), "dsui-e2e-"));
const { startServer } = await import(pathToFileURL(serverModule).href);
const stopServer = await startServer({
    port: parseInt(process.env.E2E_PORT ?? "8099"),
    host: "127.0.0.1",
    databasePath: join(directory, "e2e.db")
});

const shutdown = async () => {
    await stopServer();
    rmSync(directory, { recursive: true, force: true });
    process.exit(0);
};
["SIGINT", "SIGTERM", "SIGHUP"].forEach(signal => process.once(signal, shutdown));
