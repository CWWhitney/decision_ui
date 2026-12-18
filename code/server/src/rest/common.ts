import express from "express";

import { makeErrorResponseBody, type Schema, validateSchema } from "@decision-support-ui/common";

export const validateJsonBody = (schema: Schema) => {
    const validate = validateSchema(schema);

    return (req: express.Request, res: express.Response, next: express.NextFunction) => {
        const error = validate(req.body);

        if (error) {
            return res
                .status(400)
                .json(
                    makeErrorResponseBody(
                        `validation for path '${req.originalUrl}' and schema ` +
                            `'${(schema as any)?.title ?? "unknown schema"}' failed:\n\n${error}`
                    )
                );
        }

        next();
    };
};
