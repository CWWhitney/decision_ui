<script setup lang="ts">
    import GlobalDialogs from "./composites/global/GlobalDialogs.vue";
    import GlobalShortcuts from "./composites/global/GlobalShortcuts.vue";
    import GlobalSnackbar from "./composites/global/GlobalSnackbar.vue";
    import GlobalTensorflowSetup from "./composites/global/GlobalTensorflowSetup.vue";
</script>

<template>
    <v-app>
        <router-view />
        <GlobalShortcuts />
        <GlobalDialogs />
        <GlobalTensorflowSetup />
        <GlobalSnackbar />
    </v-app>
</template>

<style language="scss">
    body {
        margin: 0;
        font-family: Roboto !important;
    }

    html,
    body,
    #app {
        height: 100%;
        overflow: hidden;
    }
</style>
