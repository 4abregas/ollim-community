<script lang="ts">
    import { outputState, outputs } from "../../stores"
    import { easyLive } from "./liveInfo"
    import { getOutputWindowIds } from "../helpers/output"
    import T from "../helpers/T.svelte"

    // real state, same sources as the 회중 / 스테이지 / 송출 row of the presentation page
    function windowsShown(kind: "audience" | "stage", _updater: any) {
        const ids = getOutputWindowIds(kind)
        return ids.some((id) => $outputState.find((a) => a.id === id)?.active === true)
    }
    $: audienceOn = windowsShown("audience", [$outputs, $outputState])
    $: stageOn = windowsShown("stage", [$outputs, $outputState])

    $: isStreaming = $easyLive.streaming
    $: liveState = $easyLive.state
    // same source as the 조작 dock
</script>

<div class="status">
    <span><i class:on={stageOn}></i><T id={stageOn ? "easy.status_stage_on" : "easy.status_stage_off"} /></span>
    <span><i class:on={audienceOn}></i><T id={audienceOn ? "easy.status_audience_on" : "easy.status_audience_off"} /></span>
    <span>
        <i class:live={isStreaming && liveState === "live"} class:wait={isStreaming && liveState !== "live"}></i>
        {#if isStreaming}
            {#if liveState === "live"}
                <T id="easy.status_live" replace={[$easyLive.elapsed]} />
            {:else if liveState === "error"}
                <T id="output.live_state_error" />
            {:else}
                <T id="output.live_state_connecting" />
            {/if}
        {:else}
            <T id="easy.status_live_off" />
        {/if}
    </span>
</div>

<style>
    .status {
        height: 32px;
        flex: none;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 26px;
        padding: 0 16px;
        font-size: 0.85em;
        opacity: 0.85;
        background-color: var(--primary-darker);
        border-top: 1px solid var(--primary-lighter);
    }
    i {
        display: inline-block;
        width: 9px;
        height: 9px;
        margin-right: 6px;
        border-radius: 50%;
        background-color: var(--status-idle);
    }
    i.on {
        background-color: var(--status-live);
    }
    i.live {
        background-color: var(--status-record);
    }
    i.wait {
        background-color: var(--status-warning);
    }
</style>
