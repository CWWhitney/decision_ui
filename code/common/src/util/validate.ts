import { compileSchema, draft07, type JsonError, type JsonSchema } from "json-schema-library";
import { getLocation, getParsedByObject, type ParsedJson } from "jsonpos";
import { codeFrameColumns } from "awesome-code-frame";

/**
 * A JSON schema (draft-07).
 */
export type Schema = JsonSchema;

const CODE_LINES_ABOVE = 5;
const CODE_LINES_BELOW = 3;

/**
 * Converts a JSON pointer (e.g. `#/graph/nodes/2`) into a list of path segments.
 */
const parseJsonPointer = (pointer: string): string[] => {
    return pointer
        .replace(/^#\/?/, "")
        .split("/")
        .filter(segment => segment.length > 0)
        .map(segment => decodeURIComponent(segment).replaceAll("~1", "/").replaceAll("~0", "~"));
};

/**
 * Returns the most specific errors. Errors of combining keywords (e.g. oneOf, anyOf) contain the errors of their
 * sub-schemas, which describe the actual problem much better than the combined error.
 */
const collectLeafErrors = (errors: JsonError[]): JsonError[] => {
    return errors.flatMap(error => {
        const nested = (error.data?.errors as (JsonError | JsonError[])[] | undefined)?.flat();
        return nested && nested.length > 0 ? collectLeafErrors(nested) : [error];
    });
};

/**
 * Combines the error message with an excerpt of the (pretty-printed) json data at the location of the error.
 */
const formatErrorWithCode = (error: JsonError, parsed: ParsedJson | undefined): string => {
    if (!parsed) {
        return error.message;
    }
    try {
        const { start, end } = getLocation(parsed, { path: parseJsonPointer(error.data?.pointer ?? "#") });
        if (!start) {
            return error.message;
        }
        // only mark the beginning of objects and arrays that span multiple lines
        const markEnd = end && end.line == start.line ? end : undefined;
        return codeFrameColumns(
            parsed.jsonString,
            { start, end: markEnd },
            { message: error.message, linesAbove: CODE_LINES_ABOVE, linesBelow: CODE_LINES_BELOW }
        );
    } catch {
        return error.message;
    }
};

/**
 * Formats validation errors as readable text, including an excerpt of the json data for each error.
 */
const formatValidationErrors = (errors: JsonError[], data: unknown): string => {
    let parsed: ParsedJson | undefined;
    try {
        parsed = getParsedByObject(data, 2);
    } catch {
        // data can not be converted to json (e.g. undefined), show messages only
        parsed = undefined;
    }

    // the same error can be reported by multiple sub-schemas
    const unique = new Map<string, JsonError>();
    for (const error of collectLeafErrors(errors)) {
        unique.set(`${error.data?.pointer}|${error.message}`, error);
    }
    return [...unique.values()].map(error => formatErrorWithCode(error, parsed)).join("\n\n");
};

/**
 * Returns a function that validates json data against a schema (draft-07).
 *
 * Validation does not use `eval` or `new Function`, such that it works with a strict Content Security Policy.
 *
 * @param schema the schema
 * @returns a function returning a readable error message, or false if the data is valid
 */
export const validateSchema = <T>(schema: Schema): ((json: T) => string | false) => {
    const node = compileSchema(schema, { drafts: [draft07] });
    return (json: T) => {
        try {
            if (json === undefined) {
                // json-schema-library accepts undefined, but it is not valid json (e.g. an empty response body)
                return "no data to validate (value is undefined)";
            }
            const { valid, errors } = node.validate(json);
            if (valid) {
                return false;
            }
            return errors.length > 0 ? formatValidationErrors(errors, json) : "unknown validation error";
        } catch (e) {
            console.warn("unexpected error validating json", e);
            return `unexpected validation error: ${e.message}`;
        }
    };
};
