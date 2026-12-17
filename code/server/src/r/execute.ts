import { mkdtempSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { exec } from "child_process";
import { logger } from "../logging.js";
import * as common from "@decision-support-ui/common";

interface RExecutionCsvResult {
    resultsCsv: string | null;
    error: common.RExecutionError | null;
}

const asyncExecuteR = async (
    rScriptExecutablePath: string,
    rScriptFilepath: string,
    resultsCsvFilepath: string,
    timeout: number
) => {
    logger.debug(`execute Rscript`);
    return new Promise<RExecutionCsvResult>(resolve => {
        exec(`${rScriptExecutablePath} ${rScriptFilepath}`, { timeout: timeout * 1000 }, (error, stdout, stderr) => {
            logger.debug("Rscript finished");
            if (error) {
                if (error.killed) {
                    return resolve({
                        resultsCsv: null,
                        error: {
                            reason: `timeout of ${timeout} seconds reached`,
                            stdout,
                            stderr,
                            exitcode: typeof error.code === "number" ? error.code : null
                        }
                    });
                }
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
        });
    });
};

export const executeRScript = async (
    rScriptExecutablePath: string,
    generateRScript: (estimatesCsvFilepath: string, resultsCsvFilepath: string) => string,
    estimates_csv: string,
    timeout: number
): Promise<RExecutionCsvResult> => {
    let directory: string | null = null;
    let rScriptFilepath: string | null = null;
    let estimatesCsvFilepath: string | null = null;
    let resultsCsvFilepath: string | null = null;

    try {
        directory = mkdtempSync(join(tmpdir(), "dsui-"), { encoding: "utf-8" });
        logger.debug(`write files to temporary directory ${directory}`);

        rScriptFilepath = join(directory, "script.R");
        estimatesCsvFilepath = join(directory, "estimates.csv");
        resultsCsvFilepath = join(directory, "results.csv");

        const rScript = generateRScript(estimatesCsvFilepath, resultsCsvFilepath);

        logger.debug(`execute generated RScript:\n\n${rScript}\n\n`);

        writeFileSync(rScriptFilepath, rScript, { encoding: "utf-8", flush: true });
        writeFileSync(estimatesCsvFilepath, estimates_csv, { encoding: "utf-8", flush: true });

        return await asyncExecuteR(rScriptExecutablePath, rScriptFilepath, resultsCsvFilepath, timeout);
    } finally {
        if (rScriptFilepath) {
            rmSync(rScriptFilepath, { force: true });
        }
        if (estimatesCsvFilepath) {
            rmSync(estimatesCsvFilepath, { force: true });
        }
        if (resultsCsvFilepath) {
            rmSync(resultsCsvFilepath, { force: true });
        }
        if (directory) {
            logger.debug(`remove temporary directory ${directory}`);
            rmdirSync(directory);
        }
    }
};
