<script setup lang="ts">
    import type { Chart } from "chart.js";
    import { onBeforeUnmount, onMounted, onUpdated, ref, useTemplateRef } from "vue";
    import { drawMultiHistogramChart } from "../../charts/histogram";
    import { downloadChart } from "../../charts/download";
    import ChartDownloadButtons from "./ChartDownloadButtons.vue";
    import { CHART_DOWNLOAD_DPR } from "../../common/constants";

    const { bins, counts, labels, title } = defineProps<{
        bins: number[];
        counts: number[][];
        labels: string[];
        title: string;
    }>();

    const canvas = useTemplateRef<HTMLCanvasElement | null>("canvas");
    const graph = ref<Chart<"bar"> | Chart<any> | null>(null);

    const getCanvasContext = () => {
        if (!canvas.value) {
            // canvas not mounted yet
            return null;
        }

        const ctx = canvas.value.getContext("2d");
        if (!ctx) {
            // canvas not ready or not supported
            return null;
        }

        return ctx;
    };

    const drawChart = (dpr: number = window.devicePixelRatio) => {
        const ctx = getCanvasContext();
        if (ctx == null) {
            // no canvas context
            return;
        }
        graph.value = drawMultiHistogramChart(graph.value, ctx, bins, counts, labels, dpr);
    };

    const download = (filetype: string) => {
        downloadChart(
            dpr => {
                drawChart(dpr);
                return canvas.value;
            },
            title,
            filetype,
            CHART_DOWNLOAD_DPR
        );
    };

    onMounted(() => {
        drawChart();
    });

    onUpdated(() => {
        drawChart();
    });

    onBeforeUnmount(() => {
        if (graph.value) {
            graph.value.destroy();
        }
    });
</script>

<template>
    <div class="container">
        <ChartDownloadButtons :download="download" />
        <div class="canvasContainer">
            <!-- histogram data as attribute, such that end-to-end tests can compare results -->
            <canvas ref="canvas" class="canvas" :data-histogram="JSON.stringify({ bins, counts, labels })" />
        </div>
    </div>
</template>

<style scoped lang="scss">
    .container {
        flex-grow: 1;
        display: flex;
        flex-direction: column;
    }

    .canvasContainer {
        flex-grow: 1;
        height: 100%;
        width: 100%;
        overflow: hidden;
        position: relative;
        min-width: 30em;
        min-height: 20em;
    }

    .canvas {
        position: absolute;
    }

    .downloadButtons {
        text-align: right;
    }
</style>
