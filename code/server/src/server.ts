import * as path from "path";
import express from "express";
import compress from "compression";
import cors from "cors";
import * as http from "http";
import nocache from "nocache";

import { fileURLToPath } from "url";
import { dirname } from "path";
import { CSP_MODES, getCspHeaders, isCspMode } from "@decision-support-ui/common";

import { logger } from "./logging.js";
import { getRestApi } from "./rest/index.js";
import { loadDatabase } from "./state/database.js";
import { DSUI_CONTENT_SECURITY_POLICY, DSUI_DATABASE_PATH, DSUI_R_SCRIPT_PATH } from "./constants.js";

export const startServer = async ({
    port = 8080,
    host,
    databasePath = DSUI_DATABASE_PATH,
    rScriptPath = DSUI_R_SCRIPT_PATH,
    csp = DSUI_CONTENT_SECURITY_POLICY,
    staticPath = path.join(dirname(fileURLToPath(import.meta.url)), "../../../frontend/dist/webapp"),
    corsOrigins = []
}: {
    port?: number;
    // network interface to listen on, all interfaces if undefined
    host?: string;
    databasePath?: string;
    rScriptPath?: string;
    csp?: string;
    // directory of the webapp files that are served
    staticPath?: string;
    // origins that may send cross-origin requests, none by default (the webapp is served from the same origin)
    corsOrigins?: string[];
} = {}) => {
    logger.info("starting web server");

    // fall back to the strictest mode, such that a misconfiguration never weakens the policy
    const cspMode = isCspMode(csp) ? csp : "enforce";
    if (cspMode !== csp) {
        logger.warn(
            `invalid content security policy mode '${csp}', ` +
                `expected one of: ${CSP_MODES.join(", ")}; using 'enforce' instead`
        );
    }

    await loadDatabase(databasePath);

    // setup express
    const app = express();
    const httpServer = http.createServer(app);

    // enable cors only for explicitly allowed origins
    if (corsOrigins.length > 0) {
        logger.info(`allow cross-origin requests from: ${corsOrigins.join(", ")}`);
        app.use(cors({ origin: corsOrigins }));
    }

    // enable compression
    app.use(compress());

    // disable caching
    app.use(nocache());
    app.set("etag", false);

    // content security policy
    logger.info(`content security policy: ${cspMode}`);
    const cspHeaders = getCspHeaders(cspMode);
    app.use((_req, res, next) => {
        res.set(cspHeaders);
        next();
    });

    // enable json parsing
    app.use(express.json());

    app.use("/api", getRestApi({ rScriptPath }));

    // serve static files
    logger.info(`serving from ${staticPath}`);
    app.use(express.static(staticPath, { etag: false }));

    // wait until the server accepts connections, such that the webapp can be loaded right away
    const serverHandle = await new Promise<http.Server>((resolve, reject) => {
        httpServer.once("error", reject);
        httpServer.listen(port, host, () => {
            const interfaces = host ? "" : " (all network interfaces)";
            logger.info(`listening on http://${host ?? "localhost"}:${port}/${interfaces}`);
            resolve(httpServer);
        });
    });

    const cleanup = async () => {
        if (serverHandle) {
            logger.info("stop web server");
            serverHandle.close();
        }
    };

    return cleanup;
};
