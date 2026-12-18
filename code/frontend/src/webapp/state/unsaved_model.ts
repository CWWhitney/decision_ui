import { computed, ref } from "vue";
import { defineStore } from "pinia";

import * as common from "@decision-support-ui/common";

import { useValidatedSessionStorage } from "./io";
import { useGraphStore } from "./graph";
import { useMetadataStore } from "./metadata";
import { useEditorStore } from "./editor";
import { useComputationStore } from "./computation";
import { useSaveModelDialogStore } from "./save_model_dialog";

const UNSAVED_MODEL_DIALOG_STORE_ID = "unsavedModelDialog";

interface UnsavedModelDialogPersistedState {
    modelIsUnsaved: boolean;
}

const UnsavedModelDialogPersistedSchema: common.Schema = {
    type: "object",
    properties: {
        modelIsUnsaved: { type: "boolean" }
    },
    required: ["modelIsUnsaved"]
};

const getDefaultUnsavedModelDialogPersistedState = (): UnsavedModelDialogPersistedState => {
    return {
        modelIsUnsaved: false
    };
};

export const useUnsavedModelDialogStore = defineStore(UNSAVED_MODEL_DIALOG_STORE_ID, () => {
    const graph = useGraphStore();
    const metadata = useMetadataStore();
    const editor = useEditorStore();
    const computation = useComputationStore();
    const saveModelDialog = useSaveModelDialogStore();
    const validateUnsavedModelDialogPersistedState = common.validateSchema(UnsavedModelDialogPersistedSchema);

    const isOpen = ref(false);
    const continueCallback = ref<null | (() => void)>(null);

    // --- persisted state, such that unsaved changes are still recognized after a page reload
    const persisted = useValidatedSessionStorage(
        UNSAVED_MODEL_DIALOG_STORE_ID,
        getDefaultUnsavedModelDialogPersistedState(),
        validateUnsavedModelDialogPersistedState
    );

    const modelIsUnsaved = computed(() => persisted.value.modelIsUnsaved);

    const markModelAsUnsaved = () => {
        persisted.value.modelIsUnsaved = true;
    };

    const markModelAsSaved = () => {
        persisted.value.modelIsUnsaved = false;
    };

    const reset = () => {
        isOpen.value = false;
        persisted.value = getDefaultUnsavedModelDialogPersistedState();
        continueCallback.value = null;
    };

    const openDialog = (callback: () => void) => {
        if (persisted.value.modelIsUnsaved) {
            isOpen.value = true;
            continueCallback.value = callback;
        } else if (callback) {
            callback();
        }
    };

    const closeAndSave = () => {
        isOpen.value = false;
        saveModelDialog.saveCurrent();
        if (continueCallback.value) {
            continueCallback.value();
        }
    };

    const closeWithoutSaving = () => {
        isOpen.value = false;
        if (continueCallback.value) {
            continueCallback.value();
        }
    };

    const closeAndCancel = () => {
        isOpen.value = false;
    };

    graph.$subscribe(markModelAsUnsaved);
    metadata.$subscribe(markModelAsUnsaved);
    editor.$subscribe(markModelAsUnsaved);
    computation.$subscribe(markModelAsUnsaved);

    return {
        isOpen,
        persisted,
        modelIsUnsaved,
        openDialog,
        closeAndSave,
        closeWithoutSaving,
        closeAndCancel,
        reset,
        markModelAsSaved
    };
});
