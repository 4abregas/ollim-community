<script lang="ts">
    import { createEventDispatcher } from "svelte"
    import type { Output } from "../../../types/Output"
    import { dictionary, outputState, outputs, rtmpStatus, styles } from "../../stores"
    import { translateText } from "../../utils/language"
    import T from "../helpers/T.svelte"
    import { getLiveState, liveBusy, openLiveSetup, startLiveOutput } from "../helpers/liveStream"
    import { isLayerShown, showLayerKeys } from "../helpers/outputLayers"
    import { getOutputResolution, stopRtmpStreaming } from "../helpers/output"
    import { canDisableOutput, toggleOutputWindow, updateOutput } from "../helpers/outputSettings"
    import { hasStreamableDestination } from "../helpers/rtmpDestinations"
    import { getMultiviewSourceIds } from "../helpers/outputKinds"
    import PreviewOutput from "../output/preview/PreviewOutput.svelte"
    import MultiviewGrid from "./MultiviewGrid.svelte"
    import { findOutputMonitor, type Monitor } from "./monitors"

    export let output: Output & { id: string }
    export let index = 1
    export let monitors: Monitor[] = []
    export let selected = false
    export let now = Date.now()

    const dispatch = createEventDispatcher()

    // the hidden live (송출) output has no window: its switch starts / stops the stream
    $: isLive = !!output.invisible && !!output.rtmp
    $: isStage = !!output.stageOutput
    $: isMultiview = !!output.multiview
    $: tagLabel = isLive ? "output.is_live" : isMultiview ? "controls.multiview" : isStage ? "menu.stage" : "controls.audience"

    // other kinds of output shown as extra tags
    $: extraTags = [output.ndi ? "NDI" : "", output.omt ? "OMT" : "", output.webrtc ? "WebRTC" : "", output.blackmagic ? "Blackmagic" : "", output.rtmp && !isLive ? "RTMP" : ""].filter(Boolean)

    // what this output shows (missing = shown, except 공지)
    $: multiviewCount = isMultiview ? getMultiviewSourceIds($outputs, output.id).length : 0
    $: contentChips = isMultiview ? [] : isStage ? ["controls.stage_layout_chip", "controls.stage_message_chip"] : showLayerKeys.filter((key) => isLayerShown(output.showLayers, key)).map((key) => "outputs_page.layer_" + key)

    // state
    $: windowShown = $outputState.find((a) => a.id === output.id)?.active === true
    $: streaming = !!output.rtmpData?.streaming
    $: liveState = getLiveState(output.id, $rtmpStatus, $outputs)
    $: liveStateLabel = liveState === "idle" ? "output.live_state_idle" : liveState === "connecting" ? "output.live_state_connecting" : liveState === "error" ? "output.live_state_error" : "output.live_state_live"
    $: on = isLive ? streaming : output.invisible ? !!output.enabled : !!output.enabled && windowShown

    function formatElapsed(ms: number) {
        const s = Math.floor(Math.max(0, ms) / 1000)
        const pad = (n: number) => n.toString().padStart(2, "0")
        return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
    }
    $: stateText = isLive ? translateText(liveStateLabel, $dictionary) + (streaming && liveState === "live" && output.rtmpData?.startedAt ? " " + formatElapsed(now - output.rtmpData.startedAt) : "") : translateText(on ? "controls.on" : "controls.off", $dictionary)

    // where it comes out
    $: monitor = findOutputMonitor(output, monitors)
    $: resolution = getOutputResolution(output.id, $outputs, false, "", $styles)
    $: placeText = output.invisible ? `${resolution.width}×${resolution.height}` : monitor ? `${translateText("outputs_page.monitor_n", $dictionary, [String(monitor.number)])} · ${monitor.bounds.width}×${monitor.bounds.height}` : translateText("outputs_page.window_mode", $dictionary)

    // switch
    $: canDisable = canDisableOutput(output)
    $: switchDisabled = (isLive && $liveBusy) || (!isLive && output.invisible && output.enabled && !canDisable)
    function toggle(e: Event) {
        e.stopPropagation()
        if (switchDisabled) return

        // select the card first: the settings popups (choose screen) follow the selected output
        dispatch("select")
        blur()

        // stopping always works, starting needs a destination (otherwise the existing live setup opens)
        if (isLive) {
            if (streaming) stopRtmpStreaming(output.id, true)
            else if (hasStreamableDestination(output.rtmpData)) startLiveOutput(output.id)
            else openLiveSetup()
            return
        }

        // a disabled output is enabled first (like the enabled switch of Settings > Output)
        if (!output.enabled) {
            updateOutput("enabled", true, output.id)
            if (!output.invisible) setTimeout(() => toggleOutputWindow(output.id, true), 150)
            return
        }

        // network outputs without a window only switch on / off
        if (output.invisible) {
            updateOutput("enabled", false, output.id)
            return
        }

        toggleOutputWindow(output.id, !windowShown)
    }

    // the page shortcuts (number keys) need the focus to leave the card
    function blur() {
        const elem = document.activeElement as HTMLElement | null
        if (elem && elem !== document.body && !elem.closest("input, textarea")) elem.blur()
    }

    $: switchTitle = isLive ? (streaming ? "output.live_stop" : "output.live_start") : isStage ? (on ? "controls.stage_hide" : "controls.stage_show") : output.invisible ? (on ? "outputs_page.hide_window" : "outputs_page.show_window") : on ? "controls.audience_hide" : "controls.audience_show"

    function select() {
        dispatch("select")
        blur()
    }

    function onKey(e: KeyboardEvent) {
        if (e.target !== e.currentTarget) return
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            dispatch("select")
        }
    }
</script>

<div class="card" class:selected class:stage={isStage} class:multiview={isMultiview} class:live={isLive} id="outputCard_{output.id}" role="button" tabindex="0" on:click={select} on:keydown={onKey}>
    <div class="head">
        <span class="number">{index}</span>
        <span class="name">{output.name || translateText("main.unnamed", $dictionary)}</span>
        {#each extraTags as tag}<span class="tag extra">{tag}</span>{/each}
        <span class="tag type"><T id={tagLabel} /></span>
    </div>

    <div class="thumb" class:off={!output.enabled}>
        {#if output.enabled && isMultiview}
            <!-- the same grid as the screen, small (the tiles are mirrors of the other outputs) -->
            <div class="inner"><MultiviewGrid outputId={output.id} small /></div>
        {:else if output.enabled}
            <div class="inner">
                <!-- no output transitions in the thumbnails: they would keep this page from closing -->
                <PreviewOutput outputId={output.id} disableTransitions />
            </div>
        {:else}
            <!-- a disabled output has no window: no player is mounted for it -->
            <div class="inner placeholder">
                <span class="phName">{output.name || translateText("main.unnamed", $dictionary)}</span>
                <span class="phState"><T id="controls.off" /></span>
            </div>
        {/if}
    </div>

    <div class="chips">
        {#if isMultiview}<span class="chip"><T id="outputs_page.multiview_count" replace={[String(multiviewCount)]} /></span>{/if}
        {#each contentChips as chip}<span class="chip" class:announce={chip === "outputs_page.layer_announcement"}><T id={chip} /></span>{/each}
    </div>

    <div class="foot">
        <span class="dot" class:on class:live={isLive} class:connecting={isLive && streaming && liveState === "connecting"} class:error={isLive && streaming && liveState === "error"}></span>
        <span class="state">{stateText}</span>
        <span class="place">{placeText}</span>

        <div class="switch" class:on class:disabled={switchDisabled} role="switch" aria-checked={on} tabindex="0" title={translateText(switchTitle, $dictionary)} on:click={toggle} on:keydown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), toggle(e))}>
            <div class="thumbDot" />
        </div>
    </div>
</div>

<style>
    .card {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
        padding: 10px;
        background-color: var(--primary);
        border: 2px solid var(--primary-lighter);
        border-radius: 6px;
        cursor: pointer;
    }
    .card:hover {
        border-color: var(--hover);
    }
    .card.selected {
        border-color: var(--secondary);
    }

    .head {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
    }
    .number {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background-color: var(--primary-lighter);
        font-size: 0.8em;
        font-weight: bold;
    }
    .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-weight: bold;
    }
    .tag {
        flex: none;
        padding: 1px 8px;
        border: 1px solid var(--connected);
        border-radius: 10px;
        color: var(--connected);
        font-size: 0.75em;
        white-space: nowrap;
    }
    .card.stage .tag.type {
        border-color: var(--status-stage);
        color: var(--status-stage);
    }
    .card.multiview .tag.type {
        border-color: var(--status-warning);
        color: var(--status-warning);
    }
    .card.live .tag.type {
        border-color: var(--status-record);
        color: var(--status-record);
    }
    .tag.extra {
        border-color: var(--primary-lighter);
        color: var(--text);
        opacity: 0.7;
    }

    .thumb {
        position: relative;
        width: 100%;
        aspect-ratio: 16 / 9;
        /* short windows: keep room for at least two rows of cards */
        max-height: max(150px, 24vh);
        overflow: hidden;
        background-color: #000;
        border-radius: 3px;
    }
    .thumb .inner {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .placeholder {
        flex-direction: column;
        gap: 4px;
        opacity: 0.6;
    }
    .phName {
        font-weight: bold;
    }
    .phState {
        font-size: 0.8em;
    }

    .foot {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        font-size: 0.85em;
    }
    .state {
        flex: none;
        font-variant-numeric: tabular-nums;
    }
    .place {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        opacity: 0.6;
    }

    .dot {
        flex: none;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background-color: var(--primary-lighter);
        border: 1px solid rgb(255 255 255 / 0.25);
    }
    .dot.on {
        background-color: var(--connected);
        border-color: var(--connected);
    }
    .dot.live.on {
        background-color: var(--status-record);
        border-color: var(--status-record);
    }
    .dot.connecting {
        background-color: var(--status-warning);
        border-color: var(--status-warning);
    }
    .dot.error {
        background-color: var(--disconnected);
        border-color: var(--disconnected);
    }

    .switch {
        flex: none;
        position: relative;
        width: 36px;
        height: 20px;
        border-radius: 10px;
        background-color: var(--primary-lighter);
        cursor: pointer;
        transition: background-color 0.15s;
    }
    .switch.on {
        background-color: var(--connected);
    }
    .switch.disabled {
        opacity: 0.4;
        cursor: default;
    }
    .thumbDot {
        position: absolute;
        top: 2px;
        left: 2px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background-color: #fff;
        transition: left 0.15s;
    }
    .switch.on .thumbDot {
        left: 18px;
    }

    .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        min-height: 18px;
        padding: 4px 10px 0;
    }
    .chip.announce {
        color: var(--status-live);
        background-color: transparent;
        border: 1px solid var(--status-live);
        opacity: 1;
    }
    .chip {
        padding: 1px 7px;
        border-radius: 9px;
        font-size: 0.75em;
        background-color: var(--primary-lighter);
        opacity: 0.85;
    }
</style>
