import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { ChildProcess, execFile, spawnSync } from "child_process";
import { logger } from "../logging.js";
import * as common from "@decision-support-ui/common";

interface RExecutionCsvResult {
    resultsCsv: string | null;
    error: common.RExecutionError | null;
}

/**
 * Terminates a child process including all processes it started.
 *
 * On Windows, killing a process does not terminate its children, and Rscript.exe may start R as a separate
 * child process. The whole process tree is therefore terminated with `taskkill`. On other platforms, Rscript
 * replaces itself with R, such that terminating the process itself is sufficient.
 *
 * @param child the child process to terminate
 */
const terminateProcessTree = (child: ChildProcess) => {
    if (child.pid === undefined) {
        return;
    }
    if (process.platform === "win32") {
        const result = spawnSync("taskkill", ["/pid", `${child.pid}`, "/T", "/F"], { windowsHide: true });
        if (result.status !== 0) {
            logger.warn(`failed to terminate Rscript process tree (pid ${child.pid}): ${result.stderr}`);
        }
    } else {
        child.kill("SIGTERM");
    }
};

const asyncExecuteR = async (
    rScriptExecutablePath: string,
    rScriptFilepath: string,
    resultsCsvFilepath: string,
    timeout: number
) => {
    logger.debug(`execute Rscript`);
    return new Promise<RExecutionCsvResult>(resolve => {
        let timedOut = false;

        // execute Rscript directly (without a shell), such that the timeout terminates R itself and
        // file paths containing spaces are passed correctly
        const child = execFile(
            rScriptExecutablePath,
            [rScriptFilepath],
            { windowsHide: true },
            (error, stdout, stderr) => {
                clearTimeout(timeoutHandle);
                logger.debug("Rscript finished");
                if (timedOut) {
                    return resolve({
                        resultsCsv: null,
                        error: {
                            reason: `timeout of ${timeout} seconds reached`,
                            stdout,
                            stderr,
                            exitcode: null
                        }
                    });
                }
                if (error) {
                    return resolve({
                        resultsCsv: null,
                        error: {
                            reason: `Rscript failed with non-zero exit code`,
                            stdout,
                            stderr,
                            exitcode: typeof error.code === "number" ? error.code : null
                        }
                    });
                }

                const resultsCsv = readFileSync(resultsCsvFilepath, "utf-8");

                return resolve({
                    resultsCsv,
                    error: null
                });
            }
        );

        const timeoutHandle = setTimeout(() => {
            logger.info(`Rscript did not finish within ${timeout} seconds, terminate it`);
            timedOut = true;
            terminateProcessTree(child);
        }, timeout * 1000);
    });
};

/**
 * Removes the temporary directory and all files in it.
 *
 * Failing to remove it must not hide the actual result of the R execution, therefore errors are only logged.
 * Retries cover the short time after a terminated process on Windows until its open file handles are released.
 *
 * @param directory the temporary directory to remove
 */
const removeTemporaryDirectory = (directory: string) => {
    logger.debug(`remove temporary directory ${directory}`);
    try {
        rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch (e) {
        logger.warn(`failed to remove temporary directory ${directory}: ${e}`);
    }
};

export const executeRScript = async (
    rScriptExecutablePath: string,
    generateRScript: (estimatesCsvFilepath: string, resultsCsvFilepath: string) => string,
    estimates_csv: string,
    timeout: number
): Promise<RExecutionCsvResult> => {
    let directory: string | null = null;

    try {
        directory = mkdtempSync(join(tmpdir(), "dsui-"), { encoding: "utf-8" });
        logger.debug(`write files to temporary directory ${directory}`);

        const rScriptFilepath = join(directory, "script.R");
        const estimatesCsvFilepath = join(directory, "estimates.csv");
        const resultsCsvFilepath = join(directory, "results.csv");

        const rScript = generateRScript(estimatesCsvFilepath, resultsCsvFilepath);

        logger.debug(`execute generated RScript:\n\n${rScript}\n\n`);

        writeFileSync(rScriptFilepath, rScript, { encoding: "utf-8", flush: true });
        writeFileSync(estimatesCsvFilepath, estimates_csv, { encoding: "utf-8", flush: true });

        return await asyncExecuteR(rScriptExecutablePath, rScriptFilepath, resultsCsvFilepath, timeout);
    } finally {
        if (directory) {
            removeTemporaryDirectory(directory);
        }
    }
};
