import { type Schema } from "../../util/validate";
import { DISTRIBUTION_TYPES, DistributionType } from "../../compute";

export const ESTIMATE_FUNCTION_TYPE = "estimate";
export const OPERATION_FUNCTION_TYPE = "operation";
export const LOOP_FUNCTION_TYPE = "loop";
export const RESULT_FUNCTION_TYPE = "result";
export const EMPTY_FUNCTION_TYPE = "empty";

export type EstimateFunctionType = "estimate";
export type OperationFunctionType = "operation";
export type LoopFunctionType = "loop";
export type ResultFunctionType = "result";
export type EmptyFunctionType = "empty";

export type NodeFunctionType =
    | EstimateFunctionType
    | OperationFunctionType
    | LoopFunctionType
    | ResultFunctionType
    | EmptyFunctionType;

export type VariableNodeFunctionType =
    | EstimateFunctionType
    | OperationFunctionType
    | LoopFunctionType
    | ResultFunctionType;

export const AVAILABLE_NODE_FUNCTION_TYPES: NodeFunctionType[] = [
    ESTIMATE_FUNCTION_TYPE,
    OPERATION_FUNCTION_TYPE,
    LOOP_FUNCTION_TYPE,
    RESULT_FUNCTION_TYPE
];

// node function state

export interface AbstractNodeFunctionState<T extends NodeFunctionType> {
    type: T;
}

export interface AbstractVariableNodeFunctionState<
    T extends VariableNodeFunctionType
> extends AbstractNodeFunctionState<T> {
    variable: string;
    unit: string;
}

export interface EstimateNodeFunctionState extends AbstractVariableNodeFunctionState<EstimateFunctionType> {
    distribution: DistributionType;
    lower: number;
    upper: number;
    comment: string;
    isModifiable: boolean;
    lowerBounds: [number, number];
    upperBounds: [number, number];
    rangeStep: number;
}

export const EstimateNodeFunctionSchema: Schema = {
    type: "object",
    properties: {
        distribution: { enum: DISTRIBUTION_TYPES },
        lower: { type: "number" },
        upper: { type: "number" },
        comment: { type: "string" },
        isModifiable: { type: "boolean" },
        lowerBounds: { type: "array", items: [{ type: "number" }, { type: "number" }] },
        upperBounds: { type: "array", items: [{ type: "number" }, { type: "number" }] },
        rangeStep: { type: "number" }
    },
    required: ["distribution", "lower", "upper", "comment", "isModifiable", "lowerBounds", "upperBounds", "rangeStep"]
};

export interface OperationNodeFunctionState extends AbstractVariableNodeFunctionState<OperationFunctionType> {
    expression: string;
}

export const OperationNodeFunctionSchema: Schema = {
    type: "object",
    properties: {
        expression: { type: "string" }
    },
    required: ["expression"]
};

export interface LoopNodeFunctionState extends AbstractVariableNodeFunctionState<LoopFunctionType> {
    iterationsExpression: string;
    initExpression: string;
    loopExpression: string;
}

export const LoopNodeFunctionSchema: Schema = {
    type: "object",
    properties: {
        iterationsExpression: { type: "string" },
        initExpression: { type: "string" },
        loopExpression: { type: "string" }
    },
    required: ["iterationsExpression", "initExpression", "loopExpression"]
};

export interface ResultNodeFunctionState extends AbstractVariableNodeFunctionState<ResultFunctionType> {
    expression: string;
}

export const ResultNodeFunctionSchema: Schema = {
    type: "object",
    properties: {
        expression: { type: "string" }
    },
    required: ["expression"]
};

export type EmptyNodeFunctionState = AbstractNodeFunctionState<EmptyFunctionType>;

export const EmptyNodeFunctionSchema: Schema = {
    type: "object"
};

export type VariableNodeFunctionState =
    | EstimateNodeFunctionState
    | OperationNodeFunctionState
    | LoopNodeFunctionState
    | ResultNodeFunctionState;

export type NodeFunctionState = VariableNodeFunctionState | EmptyNodeFunctionState;

export const NodeVariableFunctionSchema: Schema = {
    type: "object",
    properties: {
        type: { enum: AVAILABLE_NODE_FUNCTION_TYPES },
        variable: { type: "string" },
        unit: { type: "string" }
    },
    required: ["type", "variable", "unit"],
    allOf: [
        {
            if: {
                properties: { type: { const: ESTIMATE_FUNCTION_TYPE } },
                required: ["type"]
            },
            then: EstimateNodeFunctionSchema
        },
        {
            if: {
                properties: { type: { const: OPERATION_FUNCTION_TYPE } },
                required: ["type"]
            },
            then: OperationNodeFunctionSchema
        },
        {
            if: {
                properties: { type: { const: LOOP_FUNCTION_TYPE } },
                required: ["type"]
            },
            then: LoopNodeFunctionSchema
        },
        {
            if: {
                properties: { type: { const: RESULT_FUNCTION_TYPE } },
                required: ["type"]
            },
            then: ResultNodeFunctionSchema
        }
    ]
};
