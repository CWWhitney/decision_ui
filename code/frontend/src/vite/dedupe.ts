/**
 * Packages that must be bundled only once.
 *
 * The common package is linked into node_modules and has its own copy of tensorflow in common/node_modules. Without
 * deduplication, tensorflow would be bundled twice (twice the size, kernels and backends registered twice).
 */
export const dedupe = [
    "@tensorflow/tfjs",
    "@tensorflow/tfjs-core",
    "@tensorflow/tfjs-backend-cpu",
    "@tensorflow/tfjs-backend-webgl",
    "@tensorflow/tfjs-converter",
    "@tensorflow/tfjs-data",
    "@tensorflow/tfjs-layers"
];
