<script lang="ts">
    import { currentOutputSettings, dictionary, outputState, outputs } from "../../stores"
    import { translateText } from "../../utils/language"
    import T from "../helpers/T.svelte"
    import { isLayerShown, matchPreset, showLayerKeys, showLayerPresets, type ShowLayerPreset } from "../helpers/outputLayers"
    import { canDeleteOutput, getMultiviewBlockReason, isAudienceOutput } from "../helpers/outputKinds"
    import { deleteOutput, setOutputKind, toggleOutputWindow, updateOutput } from "../helpers/outputSettings"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import MaterialToggleSwitch from "../inputs/MaterialToggleSwitch.svelte"
    import MaterialTextInput from "../inputs/MaterialTextInput.svelte"
    import Outputs from "../settings/tabs/Outputs.svelte"

    // settings of one output: the same form as Settings > Output (it follows the selected output), plus name, type and the window / delete actions

    export let outputId = ""

    $: output = $outputs[outputId]
    $: isLive = !!output?.invisible && !!output?.rtmp
    $: typeLabel = isLive ? "output.is_live" : output?.stageOutput ? "menu.stage" : "controls.audience"
    // 화면 종류: 회중 / 스테이지 / 모아 보기. Stage screens need a layout, so they are created on their own path and keep their kind; audience <-> multiview can be switched here.
    $: isMultiview = !!output?.multiview
    $: isStage = !!output?.stageOutput
    // recomputed whenever any output changes (adding or deleting another output changes the answer)
    $: blockReason = isMultiview || isStage ? null : getMultiviewBlockReason($outputs, outputId)
    $: canMultiview = isMultiview || blockReason === null
    $: multiviewTitle = blockReason === "last_audience" ? "outputs_page.multiview_last_audience" : blockReason === "unsupported" ? "outputs_page.multiview_unsupported" : ""
    $: deletable = canDeleteOutput($outputs, outputId)
    $: hasWindow = !!output && !output.invisible && !!output.enabled
    $: windowShown = $outputState.find((a) => a.id === outputId)?.active === true
    $: streaming = !!output?.rtmpData?.streaming || !!output?.webrtcData?.streaming

    // the settings form reads the selected output from this store
    $: if (outputId && $currentOutputSettings !== outputId) currentOutputSettings.set(outputId)

    // 표시 내용: audience outputs (the hidden live output too, so 메시지 can stay out of the stream); stage screens have their own content
    $: showContent = !!output && isAudienceOutput(output)
    $: preset = matchPreset(output?.showLayers)
    const presets: ShowLayerPreset[] = ["default", "lyrics", "announcement"]
    function applyPreset(id: ShowLayerPreset) {
        updateOutput("showLayers", { ...showLayerPresets[id] }, outputId)
    }
    function setLayer(key: string, value: boolean) {
        const next: any = {}
        showLayerKeys.forEach((k) => (next[k] = isLayerShown(output?.showLayers, k)))
        next[key] = value
        updateOutput("showLayers", next, outputId)
    }

    function remove() {
        if (output && !streaming) deleteOutput(outputId)
    }
</script>

{#if output}
    <div class="panel">
        <div class="scroll">
            <h3 class="title">{output.name || translateText("main.unnamed", $dictionary)}</h3>

            <MaterialTextInput label="inputs.name" value={output.name} on:change={(e) => updateOutput("name", e.detail, outputId)} />

            {#if isLive}
                <div class="typeRow">
                    <span class="label"><T id="outputs_page.type" /></span>
                    <span class="value"><T id={typeLabel} /></span>
                </div>
            {:else}
                <div class="typeBlock">
                    <span class="label"><T id="outputs_page.type" /></span>
                    <div class="presets">
                        <MaterialButton class="preset" isActive={!isStage && !isMultiview} disabled={isStage} title={isStage ? "outputs_page.type_stage_locked" : ""} on:click={() => isMultiview && setOutputKind(outputId, "audience")}>
                            <T id="controls.audience" />
                        </MaterialButton>
                        <MaterialButton class="preset" isActive={isStage} disabled={!isStage} title={isStage ? "" : "outputs_page.type_stage_locked"}>
                            <T id="menu.stage" />
                        </MaterialButton>
                        <MaterialButton class="preset" isActive={isMultiview} disabled={isStage || (!canMultiview && !isMultiview)} title={multiviewTitle} on:click={() => !isMultiview && setOutputKind(outputId, "multiview")}>
                            <T id="controls.multiview" />
                        </MaterialButton>
                    </div>
                </div>
            {/if}

            <Outputs autoDestination={false}>
            {#if showContent}
                <div class="content">
                    <div class="contentHead">
                        <span class="contentTitle"><T id="outputs_page.content" /></span>
                        <span class="contentHint"><T id="outputs_page.content_hint" /></span>
                    </div>
                    <div class="presets">
                        {#each presets as id}
                            <MaterialButton class="preset" isActive={preset === id} on:click={() => applyPreset(id)}>
                                <T id="outputs_page.preset_{id}" />
                            </MaterialButton>
                        {/each}
                    </div>
                    {#each showLayerKeys as key}
                        <MaterialToggleSwitch label="outputs_page.layer_{key}" description="outputs_page.layer_{key}_hint" checked={isLayerShown(output.showLayers, key)} on:change={(e) => setLayer(key, e.detail)} />
                    {/each}
                </div>
            {/if}
            </Outputs>
        </div>

        <div class="actions">
            {#if hasWindow}
                <MaterialButton variant="outlined" style="flex: 1;" on:click={() => toggleOutputWindow(outputId, !windowShown)}>
                    <T id={windowShown ? "outputs_page.hide_window" : "outputs_page.show_window"} />
                </MaterialButton>
            {/if}
            <MaterialButton variant="outlined" style="flex: 1;" red disabled={streaming || !deletable} title={streaming ? "output.stop_streaming" : !deletable ? "outputs_page.delete_last_audience" : ""} on:click={remove}>
                <T id="outputs_page.delete" />
            </MaterialButton>
        </div>
    </div>
{/if}

<style>
    .panel {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
    }

    .scroll {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        padding: 14px 16px;
    }

    .title {
        color: var(--text);
        margin-bottom: 12px;
        font-size: 1.15em;
    }

    .content {
        margin: 8px 0 12px;
        padding-bottom: 8px;
        border-bottom: 1px solid var(--primary-lighter);
    }
    .contentHead {
        display: flex;
        align-items: baseline;
        gap: 8px;
        margin-bottom: 6px;
    }
    .contentTitle {
        font-weight: bold;
    }
    .contentHint {
        opacity: 0.6;
        font-size: 0.85em;
    }
    .presets {
        display: flex;
        gap: 4px;
        margin-bottom: 4px;
    }
    .presets :global(.preset) {
        flex: 1;
        padding: 0.25em 0.4em;
        font-size: 0.9em;
        border-radius: 4px;
        background-color: var(--primary);
    }

    .typeRow {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 4px 14px;
        font-size: 0.9em;
    }
    .typeRow .label {
        opacity: 0.6;
    }

    .typeBlock {
        padding: 4px 0 12px;
    }
    .typeBlock .label {
        display: block;
        margin-bottom: 6px;
        font-size: 0.9em;
        font-weight: bold;
    }

    .actions {
        display: flex;
        gap: 8px;
        padding: 10px 16px;
        border-top: 1px solid var(--primary-lighter);
    }
</style>
