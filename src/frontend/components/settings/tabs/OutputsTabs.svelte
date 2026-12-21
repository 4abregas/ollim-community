<script lang="ts">
    import type { ClickEvent } from "../../../../types/Main"
    import type { Output } from "../../../../types/Output"
    import { activeTriggerFunction, currentOutputSettings, outputs } from "../../../stores"
    import { translateText } from "../../../utils/language"
    import Icon from "../../helpers/Icon.svelte"
    import { clone, keysToID, sortByName, sortObject } from "../../helpers/array"
    import { createOutput, updateOutput as updateOutputValue } from "../../helpers/outputSettings"
    import Tabs from "../../input/Tabs.svelte"
    import HiddenInput from "../../inputs/HiddenInput.svelte"

    // prevent "resetting" rename if output changed while renaming
    $: updatedOutputs = $outputs
    let currentOutputs = clone($outputs)
    $: {
        let newOutputs = clone(updatedOutputs)
        Object.values(newOutputs).map((a) => {
            delete a.out
            return a
        })
        let currOutputs = clone(currentOutputs)
        Object.values(currOutputs).map((a) => {
            delete a.out
            return a
        })

        if (JSON.stringify(newOutputs) !== JSON.stringify(currOutputs)) {
            currentOutputs = clone(updatedOutputs)
        }
    }

    ///

    let outputsList: Output[] = []
    $: outputsList = sortObject(sortByName(keysToID(currentOutputs)), "stageOutput")

    $: if (outputsList.length && (!$currentOutputSettings || !currentOutputs[$currentOutputSettings])) currentOutputSettings.set(outputsList.find((a) => a.enabled)?.id || outputsList[0].id || "")

    let currentOutput: Output | null = null
    $: if ($currentOutputSettings) currentOutput = { id: $currentOutputSettings, ...currentOutputs[$currentOutputSettings] }

    function updateOutput(key: string, value: any, outputId = currentOutput?.id || "") {
        updateOutputValue(key, value, outputId)
    }

    // CREATE

    $: if ($activeTriggerFunction === "create_output") onCreate()
    function onCreate(e?: ClickEvent) {
        createOutput({ skipPopup: !!e?.detail?.ctrl, currentOutputId: currentOutput?.id })
    }

    let edit: any
</script>

<Tabs id="output" tabs={outputsList} value={$currentOutputSettings || ""} newLabel="settings.new_output" class="context #output_screen" on:open={(e) => currentOutputSettings.set(e.detail)} on:create={onCreate} let:tab>
    {#if tab.stageOutput}<Icon id="stage" right title={translateText("menu.stage")} />{/if}
    {#if tab.enabled !== false}<Icon id="check" size={0.7} white right />{/if}
    <HiddenInput value={tab.name} id={"output_" + tab.id} on:edit={(e) => updateOutput("name", e.detail.value, tab.id)} bind:edit />

    <div class="right-icons">
        {#if !tab.invisible}<Icon id="hdmi" size={0.6} white title={translateText("settings.window")} />{/if}
        {#if tab.blackmagic}<Icon id="blackmagic" size={0.6} white title="Blackmagic Design" />{/if}
        {#if tab.ndi}<Icon id="ndi" size={0.6} white title="NDI" />{/if}
        {#if tab.omt}<Icon id="omt" size={0.6} white title="OMT" />{/if}
        {#if tab.webrtc}<Icon id="broadcast" size={0.6} white title="WebRTC" />{/if}
        {#if tab.rtmp}<Icon id="broadcast" size={0.6} white title="RTMP" />{/if}
    </div>

    {#if tab.color}
        <div class="color" style="--color: {tab.color};"></div>
    {/if}
</Tabs>

<style>
    .right-icons {
        display: flex;
        gap: 2px;
        margin-left: auto;
        padding-left: 8px;
        opacity: 0.7;
    }
</style>
