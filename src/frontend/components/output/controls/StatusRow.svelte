<script lang="ts">
    import { onDestroy } from "svelte"
    import { slide } from "svelte/transition"
    import { activePage, dictionary, outputs, outputState, rtmpStatus } from "../../../stores"
    import { translateText } from "../../../utils/language"
    import { getLiveOutputId, getLiveState, liveBusy, toggleLive } from "../../helpers/liveStream"
    import { getOutputWindowIds, toggleOutputGroup } from "../../helpers/output"
    import T from "../../helpers/T.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"

    // 회중 (audience) = normal output windows, 스테이지 = stage output windows

    // windows that can be shown on a screen (the hidden live output is not one of them); stage output = has a stage layout
    $: audienceIds = windowIds("audience", $outputs)
    $: stageIds = windowIds("stage", $outputs)
    function windowIds(kind: "audience" | "stage", _updater: any) {
        return getOutputWindowIds(kind)
    }

    function isShown(ids: string[], states: { id: string; active: boolean | "invisible" }[]) {
        return ids.some((id) => states.find((a) => a.id === id)?.active === true)
    }
    $: audienceOn = isShown(audienceIds, $outputState)
    $: stageOn = isShown(stageIds, $outputState)

    // confirm before closing the audience screens (same as the old toolbar button)
    let confirmStop = false
    let disableClick = false
    let cancelConfirmTimeout: NodeJS.Timeout | null = null
    function toggleAudience(e: any) {
        if (cancelConfirmTimeout) clearTimeout(cancelConfirmTimeout)

        const forceKey = !!(e.detail?.ctrl || e.ctrlKey || e.metaKey)

        if (!audienceOn || confirmStop) {
            if (confirmStop) {
                // prevent displaying just after close
                disableClick = true
                setTimeout(() => (disableClick = false), 800)
            }

            confirmStop = false
            toggleOutputGroup("audience", { force: forceKey, state: !audienceOn })
            return
        }

        if (forceKey) return

        confirmStop = true
        cancelConfirmTimeout = setTimeout(() => {
            confirmStop = false
        }, 1800)
    }

    function toggleStage(e: any) {
        // Ctrl / Cmd: show at the saved position even if it covers this window (same as the audience button)
        toggleOutputGroup("stage", { state: !stageOn, force: !!e.detail?.ctrl && !stageOn })
    }

    function openOutputSettings() {
        activePage.set("outputs")
    }

    $: audienceDisabled = (!audienceOn && !audienceIds.length) || disableClick
    $: stageDisabled = !stageIds.length

    // live (송출) state mirrors the toolbar button
    $: liveOutputId = getLiveOutputId($outputs)
    $: liveOutput = $outputs[liveOutputId]
    $: isStreaming = !!liveOutput?.rtmpData?.streaming
    $: liveState = getLiveState(liveOutputId, $rtmpStatus, $outputs)
    $: liveStateLabel = liveState === "idle" ? "output.live_state_idle" : liveState === "connecting" ? "output.live_state_connecting" : liveState === "error" ? "output.live_state_error" : "output.live_state_live"
    $: startedAt = liveOutput?.rtmpData?.startedAt || 0

    let now = Date.now()
    const interval = setInterval(() => (now = Date.now()), 1000)
    onDestroy(() => {
        clearInterval(interval)
        if (cancelConfirmTimeout) clearTimeout(cancelConfirmTimeout)
    })

    function formatElapsed(ms: number) {
        const s = Math.floor(Math.max(0, ms) / 1000)
        const pad = (n: number) => n.toString().padStart(2, "0")
        return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
    }
</script>

<div class="status">
    <div class="group">
        <div class="wrapper">
            <MaterialButton id="output_window_button" class="context #output display {audienceOn ? 'on' : 'off'}" style="padding: 0.2em 0.7em;" title="{audienceOn ? (confirmStop ? 'menu.again_confirm' : 'controls.audience_hide') : 'controls.audience_show'} [Ctrl+O]" disabled={audienceDisabled} on:click={toggleAudience}>
                <T id="controls.audience" />
                <span class="dot" class:on={audienceOn} class:confirm={confirmStop}></span>
            </MaterialButton>
            {#if confirmStop}
                <div class="click_again" transition:slide>{translateText("menu.again_confirm", $dictionary)}</div>
            {/if}
            {#if !audienceOn && !audienceIds.length}
                <!-- a disabled button cannot be clicked: this covers it and opens the output settings -->
                <div class="cover" data-title={translateText("controls.no_audience_output", $dictionary)} role="none" on:click={openOutputSettings}></div>
            {/if}
        </div>

        <MaterialButton class="stageToggle" style="padding: 0.2em 0.7em;" title={stageDisabled ? "controls.no_stage_output" : stageOn ? "controls.stage_hide" : "controls.stage_show"} disabled={stageDisabled} on:click={toggleStage}>
            <T id="menu.stage" />
            <span class="dot" class:on={stageOn}></span>
        </MaterialButton>
    </div>

    <MaterialButton class="liveStatus" style="padding: 0.2em 0.7em;" title={isStreaming ? liveStateLabel : liveOutputId ? "output.live_start" : "output.live_setup_tip"} disabled={$liveBusy} on:click={toggleLive}>
        <T id="output.is_live" />
        <span class="dot live" class:on={isStreaming && liveState === "live"} class:connecting={isStreaming && liveState === "connecting"} class:error={isStreaming && liveState === "error"}></span>
        {#if isStreaming && liveState === "live" && startedAt}
            <span class="elapsed">{formatElapsed(now - startedAt)}</span>
        {:else if isStreaming && liveState !== "live"}
            <span class="elapsed">{translateText(liveStateLabel, $dictionary)}</span>
        {/if}
    </MaterialButton>
</div>

<style>
    .status {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 4px;

        min-height: 34px;
        padding: 0 4px;
        background-color: var(--primary-darker);
        border-bottom: 1px solid var(--primary-lighter);
        font-size: 0.95em;
    }

    .group {
        display: flex;
        align-items: center;
    }

    .wrapper {
        position: relative;
        display: flex;
    }
    .click_again {
        position: absolute;
        top: 100%;
        inset-inline-start: 0;
        z-index: 40;
        white-space: nowrap;
        padding: 4px 10px;
        background-color: var(--primary-darker);
        border: 2px solid var(--secondary);
    }
    .cover {
        position: absolute;
        inset: 0;
        cursor: pointer;
    }

    .dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background-color: var(--primary-lighter);
        border: 1px solid rgb(255 255 255 / 0.25);
        flex: none;
    }
    .dot.on {
        background-color: var(--connected);
        border-color: var(--connected);
    }
    .dot.confirm {
        background-color: var(--status-warning);
        border-color: var(--status-warning);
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

    .elapsed {
        font-variant-numeric: tabular-nums;
        opacity: 0.85;
        font-size: 0.95em;
    }
</style>
