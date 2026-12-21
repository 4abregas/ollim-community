<script lang="ts">
    import { popupData, stageShows } from "../../../stores"
    import { translateText } from "../../../utils/language"
    import MaterialMultiChoice from "../../inputs/MaterialMultiChoice.svelte"

    // 회중 / 스테이지 (needs a stage layout) / 모아 보기
    const outputTypes = [
        { id: "normal", name: translateText("controls.default_output_name"), icon: "display_settings" },
        ...(Object.keys($stageShows).length ? [{ id: "stage", name: translateText("controls.default_stage_output_name"), icon: "stage" }] : []),
        { id: "multiview", name: translateText("controls.multiview"), icon: "screen" }
    ]

    function selectOutput(id) {
        popupData.set({ id: "choose_output_input", value: id })
    }
</script>

<MaterialMultiChoice options={outputTypes} on:click={(e) => selectOutput(e.detail)} />
