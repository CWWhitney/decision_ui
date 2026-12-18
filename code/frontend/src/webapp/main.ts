// vue
import { createApp } from "vue";

// state management
import { createPinia } from "pinia";

// fonts and icons (bundled, such that the app works offline)
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto/700.css";
import "@fontsource/roboto-mono/400.css";
import "@mdi/font/css/materialdesignicons.css";

// vuetify ui components
import "vuetify/styles";
import { createVuetify } from "vuetify";
import * as components from "vuetify/components";
import * as directives from "vuetify/directives";

// code highlighting
import hljsVuePlugin from "@highlightjs/vue-plugin";
import hljs from "highlight.js/lib/core";
import r from "highlight.js/lib/languages/r";
import "highlight.js/styles/github.css";

hljs.registerLanguage("r", r);

// excel editor
import VueExcelEditor from "vue3-excel-editor";

// local
import App from "./App.vue";
import router from "./router";

const vuetify = createVuetify({
    defaults: {
        global: {
            transition: false,
            reverseTransition: false
        }
    },
    components,
    directives,
    theme: {
        defaultTheme: "light"
    }
});

const pinia = createPinia();

const app = createApp(App);

app.use(router);
app.use(vuetify);
app.use(VueExcelEditor);
app.use(hljsVuePlugin);
app.use(pinia);

app.mount("#app");
