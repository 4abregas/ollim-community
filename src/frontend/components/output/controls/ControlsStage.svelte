<script lang="ts">
    import type { Option } from "../../../../types/Main"
    import { activeRename, dictionary, outLocked, outputs, outputState, stageMessage, stageShows, toggleOutputEnabled } from "../../../stores"
    import { translateText } from "../../../utils/language"
    import { getAccess } from "../../../utils/profile"
    import { keysToID, sortByName } from "../../helpers/array"
    import Icon from "../../helpers/Icon.svelte"
    import { enableStageOutput, toggleOutputs } from "../../helpers/output"
    import { newStageOutputName } from "../../helpers/outputSettings"
    import T from "../../helpers/T.svelte"
    import Dropdown from "../../inputs/Dropdown.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import { MESSAGE_MAX_LENGTH, clearStageMessage, sendStageMessage } from "../messages"
    import MaterialTextarea from "../../inputs/MaterialTextarea.svelte"
    import Center from "../../system/Center.svelte"

    // stage outputs: layout + show/hide of each stage screen
    // the whole app treats an output as a stage output when it has a layout id (a falsy value means an audience output)
    const profile = getAccess("stage")
    const readOnly = profile.global === "read"

    $: stageOutputs = sortByName(keysToID($outputs).filter((a) => a.enabled && !a.invisible && !!a.stageOutput))

    $: layoutsList = sortByName(keysToID($stageShows)).filter((a) => profile[a.id] !== "none")
    $: layoutOptions = layoutsList.map((a) => ({ id: a.id, name: a.name || translateText("main.unnamed", $dictionary) })) as Option[]

    function layoutName(layoutId: string) {
        return $stageShows[layoutId]?.name || translateText("main.unnamed", $dictionary)
    }

    const isShown = (id: string, _updater: any) => $outputState.find((a) => a.id === id)?.active === true

    // (changeStageOutputLayout skips outputs that have no layout yet, so set it directly like the output settings do)
    function setLayout(outputId: string, layoutId: string) {
        if (!layoutId || readOnly) return // never write an empty layout: that turns it into an audience output
        outputs.update((a) => {
            if (a[outputId]) a[outputId].stageOutput = layoutId
            return a
        })
    }

    // the list is clipped by the panel: open it upward when there is no room below
    let upFor: { [id: string]: boolean } = {}
    function measureUp(e: MouseEvent, id: string) {
        const el = e.currentTarget as HTMLElement
        const bottom = window.innerHeight
        const needed = Math.min(260, layoutOptions.length * 32 + 10)
        upFor[id] = bottom - el.getBoundingClientRect().bottom < needed + 40
    }

    // 스테이지 메시지: shown on every stage screen
    let messageText = $stageMessage
    // empty the box only when the shown message was cleared (never while the operator is typing)
    let lastShown = $stageMessage
    $: {
        if (lastShown && !$stageMessage) messageText = ""
        lastShown = $stageMessage
    }
    function sendMessage() {
        if ($outLocked || readOnly || !messageText.trim()) return
        sendStageMessage(messageText)
    }
    function clearMessage() {
        if ($outLocked || readOnly) return
        clearStageMessage()
        messageText = ""
    }

    function toggle(id: string, state: boolean) {
        toggleOutputs([id], { state })
    }

    // same as the output settings: a stage output always starts with a layout
    function createStageOutput() {
        const layout = layoutsList[0]
        if (!layout || readOnly) return
        toggleOutputEnabled.set(true) // disable preview output transitions (to prevent visual svelte bug)
        enableStageOutput({ stageOutput: layout.id, name: newStageOutputName() })
        activeRename.set(null) // no rename field exists here
    }
</script>

<div class="stage">
    {#if stageOutputs.length}
        {#each stageOutputs as output (output.id)}
            {@const shown = isShown(output.id, $outputState)}
            <div class="output">
                <div class="head">
                    <Icon id="stage" size={1.1} white />
                    <p class="name">{output.name || translateText("main.unnamed", $dictionary)}</p>
                    <MaterialButton class="onoff" style="padding: 0.2em 0.8em;" isActive={shown} title={shown ? "controls.stage_hide" : "controls.stage_show"} on:click={() => toggle(output.id, !shown)}>
                        <span class="dot" class:on={shown}></span>
                        <T id={shown ? "controls.on" : "controls.off"} />
                    </MaterialButton>
                </div>
                <div class="layout" on:mousedown|capture={(e) => measureUp(e, output.id)}>
                    <span class="label"><T id="controls.stage_layout" /></span>
                    <Dropdown options={layoutOptions} value={layoutName(output.stageOutput || "")} activeId={output.stageOutput || ""} disabled={readOnly} up={upFor[output.id] || false} style="width: 100%;" on:click={(e) => setLayout(output.id, e.detail.id)} />
                </div>
            </div>
        {/each}
    {:else}
        <Center faded>
            <T id="controls.no_stage_output" />
        </Center>
    {/if}

    <div class="stageMessage">
        <MaterialTextarea label="controls.stage_message" rows={2} maxlength={MESSAGE_MAX_LENGTH} disabled={readOnly} bind:value={messageText} />
        <p class="hint"><T id="controls.stage_message_hint" /></p>
        <div class="buttons">
            <MaterialButton variant="outlined" style="flex: 1;" disabled={!messageText.trim() || $outLocked || readOnly} on:click={sendMessage}>
                <T id="controls.stage_message_send" />
            </MaterialButton>
            <MaterialButton variant="outlined" style="flex: 1;" disabled={(!$stageMessage && !messageText) || $outLocked || readOnly} on:click={clearMessage}>
                <T id="controls.stage_message_clear" />
            </MaterialButton>
        </div>
    </div>

    <div class="create">
        <MaterialButton variant="outlined" icon="add" small disabled={readOnly || !layoutsList.length} title={layoutsList.length ? "" : "controls.no_stage_layouts"} on:click={createStageOutput}>
            <T id="stage.create_stage_output" />
        </MaterialButton>
    </div>
</div>

<style>
    .stage {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        overflow-y: auto;
    }

    .output {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 8px 10px;
        border-bottom: 1px solid var(--primary-lighter);
    }
    .head {
        display: flex;
        align-items: center;
        gap: 8px;
    }
    .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-weight: bold;
    }

    .layout {
        display: flex;
        align-items: center;
        gap: 8px;
    }
    .layout .label {
        flex: none;
        opacity: 0.7;
        font-size: 0.85em;
    }
    .layout :global(.dropdownElem) {
        flex: 1;
        min-width: 0;
    }
    .layout :global(.dropdownElem button) {
        width: 100%;
    }

    .dot {
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background-color: var(--primary-lighter);
        border: 1px solid rgb(255 255 255 / 0.25);
    }
    .dot.on {
        background-color: var(--connected);
        border-color: var(--connected);
    }

    .stageMessage {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 8px 10px;
        border-bottom: 1px solid var(--primary-lighter);
    }
    .hint {
        margin: 0;
        font-size: 0.75em;
        opacity: 0.6;
    }
    .stageMessage .buttons {
        display: flex;
        gap: 6px;
    }

    .create {
        display: flex;
        justify-content: center;
        padding: 10px;
    }
</style>
