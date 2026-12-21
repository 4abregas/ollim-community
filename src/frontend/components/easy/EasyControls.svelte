<script lang="ts">
    import { onDestroy } from "svelte"
    import { activePage, activeProfile, audienceMessage, outputState, outputs, profiles } from "../../stores"
    import { settingsTabs } from "../../values/tabs"
    import { isSettingsBlocked } from "../../utils/settingsAccess"
    import { liveBusy, toggleLive } from "../helpers/liveStream"
    import { getOutputWindowIds, toggleOutputGroup } from "../helpers/output"
    import T from "../helpers/T.svelte"
    import ControlsMessage from "../output/controls/ControlsMessage.svelte"
    import { easyLive } from "./liveInfo"
    import { setScreenMode } from "./screenMode"

    // 조작: the same actions as the toolbar 송출 button, the 회중 button of the presentation page and the message tab

    // 송출
    $: streaming = $easyLive.streaming
    $: liveState = $easyLive.state

    // 회중 화면 (same as the 회중 button: asks twice before the audience screens are closed)
    $: audienceIds = windowIds($outputs)
    function windowIds(_updater: any) {
        return getOutputWindowIds("audience")
    }
    $: audienceOn = audienceIds.some((id) => $outputState.find((a) => a.id === id)?.active === true)
    let confirmStop = false
    let disableClick = false
    let confirmTimeout: NodeJS.Timeout | null = null
    function toggleAudience(e: MouseEvent) {
        if (confirmTimeout) clearTimeout(confirmTimeout)
        const force = e.ctrlKey || e.metaKey

        if (!audienceOn || confirmStop) {
            if (confirmStop) {
                disableClick = true
                setTimeout(() => (disableClick = false), 800)
            }
            confirmStop = false
            toggleOutputGroup("audience", { force, state: !audienceOn })
            return
        }

        if (force) return
        confirmStop = true
        confirmTimeout = setTimeout(() => (confirmStop = false), 1800)
    }
    onDestroy(() => {
        if (confirmTimeout) clearTimeout(confirmTimeout)
    })

    // 메시지: the existing message panel (text, duration, saved messages) opens above the buttons
    let messageOpen = false
    // the panel is fixed to the window (the dock scrolls and would cut it off) and opens to the LEFT of the dock, so it never covers the 송출 / 회중 화면 buttons
    let panelStyle = ""
    function toggleMessage(e: MouseEvent) {
        messageOpen = !messageOpen
        if (!messageOpen) return
        const dock = (e.currentTarget as HTMLElement).closest(".dock")?.getBoundingClientRect()
        const right = dock ? Math.max(8, window.innerWidth - dock.left + 8) : 8
        const width = Math.max(240, Math.min(360, window.innerWidth - right - 8))
        panelStyle = `right: ${right}px;width: ${width}px;bottom: 44px;max-height: calc(100vh - 120px);`
    }
    $: messageShowing = !!$audienceMessage

    // 설정 (hidden for profiles without any settings tab, like the toolbar)
    $: profile = $profiles[$activeProfile || ""]
    $: settingsDisabled = !!profile && isSettingsBlocked(profile.access.settings, settingsTabs)

    function mousedown(e: MouseEvent) {
        if (messageOpen && !(e.target as HTMLElement)?.closest?.(".messagePanel, .messageButton")) messageOpen = false
    }
    function keydown(e: KeyboardEvent) {
        if (messageOpen && e.key === "Escape") {
            messageOpen = false
            e.stopPropagation()
        }
    }
</script>

<svelte:window on:mousedown={mousedown} on:keydown|capture={keydown} />

<div class="controls">
    <button class="cb" class:streaming={streaming} disabled={$liveBusy} on:click={toggleLive}>
        <u></u>
        <div>
            {#if streaming}<T id="output.live_stop" />{:else}<T id="output.live_start" />{/if}
            <small>
                {#if streaming && liveState === "live"}
                    <T id="easy.status_live" replace={[$easyLive.elapsed]} />
                {:else if streaming && liveState === "error"}
                    <T id="output.live_state_error" />
                {:else if streaming}
                    <T id="output.live_state_connecting" />
                {:else}
                    <T id="output.live_state_idle" />
                {/if}
            </small>
        </div>
    </button>

    <button class="cb" class:on={audienceOn} disabled={(!audienceOn && !audienceIds.length) || disableClick} on:click={toggleAudience}>
        <u></u>
        <div>
            {#if !audienceOn}<T id="controls.audience_show" />{:else if confirmStop}<T id="menu.again_confirm" />{:else}<T id="controls.audience_hide" />{/if}
            <small><T id={audienceOn ? "controls.on" : "controls.off"} /></small>
        </div>
    </button>

    <div class="messageWrap">
        <button class="cb messageButton" class:on={messageShowing} on:click={toggleMessage}>
            <u class="box"></u>
            <div>
                <T id="easy.message_show" />
                <small>{#if messageShowing}<T id="controls.message_showing" replace={[""]} />{:else}<T id="easy.message_example" />{/if}</small>
            </div>
        </button>
        {#if messageOpen}
            <div class="messagePanel" style={panelStyle} role="none">
                <ControlsMessage />
            </div>
        {/if}
    </div>

    {#if !settingsDisabled}
        <button class="cb plain" on:click={() => activePage.set("settings")}><T id="easy.settings" /></button>
    {/if}
    <button class="cb plain" on:click={() => setScreenMode("expert")}><T id="easy.to_expert" /></button>
</div>

<style>
    .controls {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
    .cb {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        height: 48px;
        padding: 0 12px;
        font-size: 1em;
        font-weight: 700;
        text-align: left;
        color: var(--text);
        background-color: var(--primary-darker);
        border: 1px solid var(--primary-lighter);
        border-radius: 8px;
        cursor: pointer;
    }
    .cb:hover:not(:disabled) {
        background-color: var(--hover);
    }
    .cb:disabled {
        opacity: 0.5;
        cursor: default;
    }
    .cb small {
        display: block;
        font-size: 0.8em;
        font-weight: 500;
        opacity: 0.7;
    }
    .cb u {
        flex: none;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background-color: var(--status-idle);
    }
    .cb u.box {
        background: none;
        border: 2px solid var(--text);
        border-radius: 3px;
    }
    .cb.on u {
        background-color: var(--status-live);
    }
    .cb.on small {
        color: var(--status-live);
        opacity: 1;
    }
    .cb.streaming {
        border-color: var(--red, #e5484d);
    }
    .cb.streaming u {
        background-color: var(--status-record);
    }
    .cb.streaming div {
        color: #fff;
    }
    .cb.streaming small {
        color: var(--status-record-text);
        opacity: 1;
    }
    .cb.plain {
        height: 40px;
        justify-content: center;
        font-weight: 600;
    }
    .messageWrap {
        position: relative;
    }
    .messagePanel {
        position: fixed;
        overflow-y: auto;
        padding: 8px;
        z-index: 60;
        background-color: var(--primary);
        border: 1px solid var(--primary-lighter);
        border-radius: 8px;
    }
</style>
