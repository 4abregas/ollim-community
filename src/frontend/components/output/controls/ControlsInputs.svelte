<script lang="ts">
    import T from "../../helpers/T.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import Loader from "../../main/Loader.svelte"
    import BMDStreams from "../../drawer/live/BMDStreams.svelte"
    import Cameras from "../../drawer/live/Cameras.svelte"
    import { clickInput } from "../../drawer/live/inputClick"
    import NDIStreams from "../../drawer/live/NDIStreams.svelte"
    import OMTStreams from "../../drawer/live/OMTStreams.svelte"
    import Screens from "../../drawer/live/Screens.svelte"
    import Windows from "../../drawer/live/Windows.svelte"

    // 영상 입력: every video input in one place (the same lists and click path as the media drawer > inputs).
    // Cameras and screen / window captures go to the video input layer; NDI / OMT / Blackmagic stay backgrounds.

    // each list reports its own count / loading state so the group can show one empty row
    let cameras: any, screens: any, windows: any, ndi: any, omt: any, blackmagic: any
    let cameraCount = 0,
        cameraLoading = true
    let screenCount = 0,
        screenLoading = true
    let windowCount = 0,
        windowLoading = true
    let ndiCount = 0,
        ndiLoading = true
    let omtCount = 0,
        omtLoading = true
    let blackmagicCount = 0

    // the capture cards stop their own streams when they are removed; the list only needs somewhere to register them
    let streams: MediaStream[] = []

    // not saved: the screen and window previews are off every time the tab is opened
    let showCaptures = false
    function toggleCaptures() {
        showCaptures = !showCaptures
        if (!showCaptures) {
            screenCount = windowCount = 0
            screenLoading = windowLoading = true
        }
    }

    $: captureCount = cameraCount + (showCaptures ? screenCount + windowCount : 0)
    $: captureLoading = cameraLoading || (showCaptures && (screenLoading || windowLoading))

    function refreshCaptures() {
        cameras?.refresh()
        screens?.refresh()
        windows?.refresh()
    }
</script>

<div class="inputs">
    <p class="caption"><T id="controls.inputs_caption" /></p>

    <!-- cameras (+ screens and windows on request) -->
    <div class="group">
        <div class="head">
            <h4><T id="controls.inputs_cameras" /></h4>
            <MaterialButton variant="outlined" small on:click={refreshCaptures}><T id="controls.refresh" /></MaterialButton>
        </div>
        <div class="cards">
            <Cameras bind:this={cameras} compact bind:count={cameraCount} bind:loading={cameraLoading} on:click={({ detail }) => clickInput(detail.event, detail.cam, "camera")} />
            {#if showCaptures}
                <Screens bind:this={screens} bind:streams bind:count={screenCount} bind:loading={screenLoading} on:click={({ detail }) => clickInput(detail.event, detail.screen, "screen")} />
                <Windows bind:this={windows} bind:streams compact bind:count={windowCount} bind:loading={windowLoading} on:click={({ detail }) => clickInput(detail.event, detail.screen, "screen")} />
            {/if}
        </div>
        {#if captureLoading}
            <div class="loading"><Loader size={0.5} /></div>
        {:else if !captureCount}
            <div class="empty"><span><T id="controls.inputs_none" /></span></div>
        {/if}
        <!-- screen and window previews are live desktop captures: only started when asked for -->
        <MaterialButton variant="outlined" small isActive={showCaptures} style="margin-top: 6px;width: 100%;" on:click={toggleCaptures}><T id="controls.inputs_show_captures" /></MaterialButton>
    </div>

    <!-- NDI + OMT -->
    <div class="group">
        <div class="head">
            <h4><T id="controls.inputs_network" /> <span class="sub">NDI · OMT</span></h4>
            <MaterialButton variant="outlined" small on:click={() => { ndi?.refresh(); omt?.refresh() }}><T id="controls.refresh" /></MaterialButton>
        </div>
        <div class="cards">
            <NDIStreams bind:this={ndi} compact bind:count={ndiCount} bind:loading={ndiLoading} on:click={({ detail }) => clickInput(detail.event, detail.screen, "ndi")} />
            <OMTStreams bind:this={omt} compact bind:count={omtCount} bind:loading={omtLoading} on:click={({ detail }) => clickInput(detail.event, detail.screen, "omt")} />
        </div>
        {#if ndiLoading}
            <div class="loading"><Loader size={0.5} /></div>
        {:else if !ndiCount}
            <div class="empty"><span>NDI: <T id="controls.inputs_none" /></span></div>
        {/if}
        {#if omtLoading}
            <div class="loading"><Loader size={0.5} /></div>
        {:else if !omtCount}
            <div class="empty"><span>OMT: <T id="controls.inputs_none" /></span></div>
        {/if}
    </div>

    <!-- Blackmagic -->
    <div class="group">
        <div class="head">
            <h4><T id="controls.inputs_blackmagic" /></h4>
            <MaterialButton variant="outlined" small on:click={() => blackmagic?.refresh()}><T id="controls.refresh" /></MaterialButton>
        </div>
        <div class="cards">
            <BMDStreams bind:this={blackmagic} compact bind:count={blackmagicCount} on:click={({ detail }) => clickInput(detail.event, detail.screen, "blackmagic")} />
        </div>
        {#if !blackmagicCount}
            <div class="empty"><span><T id="controls.inputs_none" /></span></div>
        {/if}
    </div>
</div>

<style>
    .inputs {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        padding: 8px 8px 16px;
    }

    .caption {
        margin: 0 0 8px;
        font-size: 0.85em;
        opacity: 0.6;
    }

    .group {
        margin-bottom: 14px;
    }
    .head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 6px;
    }
    h4 {
        margin: 0;
        font-size: 0.9em;
        color: var(--text);
    }
    .sub {
        margin-inline-start: 4px;
        font-size: 0.8em;
        font-weight: normal;
        opacity: 0.5;
    }

    /* three cards per row in the narrow column */
    .cards {
        display: flex;
        flex-wrap: wrap;
        align-content: flex-start;
    }
    .cards > :global(.main) {
        width: 33.333% !important;
        box-sizing: border-box;
    }

    .empty {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 4px;
        font-size: 0.85em;
        opacity: 0.85;
        border-bottom: 1px solid var(--primary-lighter);
    }
    .empty span {
        opacity: 0.7;
    }

    .loading {
        display: flex;
        justify-content: center;
        padding: 6px;
    }
</style>
