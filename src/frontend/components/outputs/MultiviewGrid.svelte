<script lang="ts">
    import { onDestroy } from "svelte"
    import { allOutputs, dictionary, outputs } from "../../stores"
    import { translateText } from "../../utils/language"
    import T from "../helpers/T.svelte"
    import { getMultiviewGrid, getMultiviewSourceIds } from "../helpers/outputKinds"
    import { setPassive } from "../output/passive"
    import PreviewOutput from "../output/preview/PreviewOutput.svelte"

    // 모아 보기: live mirrors of other outputs in one grid. Used by the multiview output window (MainOutput) and the card on the 출력 page (small).
    // The tiles are passive mirrors: videos stay muted and no timers or actions run in them.

    // everything below is a read-only picture: players muted, no cameras / captures / web pages opened again
    setPassive()

    export let outputId = ""
    /** thumbnail on the 출력 page card */
    export let small = false

    // an output window only holds its own output in `outputs`; the others come in `allOutputs`
    $: all = { ...$allOutputs, ...$outputs }
    $: self = all[outputId]
    $: ids = getMultiviewSourceIds(all, outputId)
    $: grid = getMultiviewGrid(ids.length)
    $: shownIds = ids.slice(0, grid.shown)
    $: showNames = self?.multiview?.showNames !== false
    $: loaded = Object.keys(all).length > 1

    // stream time of the tiles that are streaming
    let now = Date.now()
    const interval = setInterval(() => (now = Date.now()), 1000)
    onDestroy(() => clearInterval(interval))

    function formatElapsed(ms: number) {
        const s = Math.floor(Math.max(0, ms) / 1000)
        const pad = (n: number) => n.toString().padStart(2, "0")
        return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
    }
    function streamTime(id: string, _now: number) {
        const startedAt = all[id]?.rtmpData?.startedAt
        return startedAt ? formatElapsed(_now - startedAt) : ""
    }
    const isStreaming = (id: string, _updater: any) => !!all[id]?.rtmpData?.streaming
    function outputName(id: string, _updater: any) {
        return all[id]?.name || translateText("main.unnamed", $dictionary)
    }
</script>

<div class="grid" class:small style="grid-template-columns: repeat({grid.cols}, minmax(0, 1fr)); grid-template-rows: repeat({grid.rows}, minmax(0, 1fr));">
    {#each shownIds as id (id)}
        {@const src = all[id]}
        {@const live = isStreaming(id, all)}
        {@const bar = showNames || live}
        <div class="cell">
            <!-- tile (16:9) with the name bar attached right under it -->
            <div class="unit" class:bar>
                <div class="tile" class:off={!src?.enabled}>
                    {#if src?.enabled}
                        <PreviewOutput outputId={id} disableTransitions />
                    {:else}
                        <div class="offState"><T id="controls.off" /></div>
                    {/if}
                </div>

                {#if bar}
                    <div class="label">
                        {#if showNames}<span class="name">{outputName(id, all)}</span>{/if}
                        {#if live}
                            <span class="live"><span class="dot"></span><T id="output.is_live" />{#if streamTime(id, now)}&nbsp;{streamTime(id, now)}{/if}</span>
                        {/if}
                    </div>
                {/if}
            </div>
        </div>
    {/each}

    {#if loaded && !shownIds.length}
        <div class="empty"><T id="outputs_page.multiview_empty" /></div>
    {/if}
</div>

<style>
    .grid {
        --bar: 0px;
        --gap: 2.2vh;
        --frame: #6a6a72;
        --bar-height: max(30px, 4.4vh);
        display: grid;
        gap: var(--gap);
        width: 100%;
        height: 100%;
        box-sizing: border-box;
        padding: var(--gap);
        background-color: #26262b;
        color: #fff;
        overflow: hidden;
    }

    /* each cell is a size container: the tile + bar unit is as large as fits and keeps 16:9 for the tile */
    .cell {
        display: flex;
        align-items: center;
        justify-content: center;
        min-width: 0;
        min-height: 0;
        container-type: size;
    }
    .unit {
        --bar: 0px;
        display: flex;
        flex-direction: column;
        width: min(100cqw, calc((100cqh - var(--bar)) * 16 / 9));
        border: 2px solid var(--frame);
        box-sizing: content-box;
        background-color: #000;
    }
    .unit.bar {
        --bar: var(--bar-height);
    }
    .tile {
        position: relative;
        width: 100%;
        aspect-ratio: 16 / 9;
        overflow: hidden;
        background-color: #000;
    }
    .tile.off {
        background-color: #111;
    }
    .offState {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0.5;
        font-size: 3vh;
    }

    .label {
        flex: none;
        box-sizing: border-box;
        height: var(--bar-height);
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 1.4vw;
        padding: 0 1vw;
        background-color: var(--frame);
        font-size: max(15px, 2.6vh);
        font-weight: bold;
        line-height: 1;
        white-space: nowrap;
    }
    .name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    .live {
        display: inline-flex;
        align-items: center;
        gap: 0.4em;
        color: var(--status-record-text);
        font-variant-numeric: tabular-nums;
    }
    .dot {
        width: 0.6em;
        height: 0.6em;
        border-radius: 50%;
        background-color: var(--status-record);
    }

    .empty {
        grid-column: 1 / -1;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0.6;
        font-size: 3vh;
    }

    /* thumbnail on the 출력 page card: same look, scaled */
    .grid.small {
        --gap: 4px;
        --bar-height: 13px;
    }
    .small .unit {
        border-width: 1px;
    }
    .small .label {
        font-size: 9px;
        padding: 0 3px;
    }
    .small .offState,
    .small .empty {
        font-size: 11px;
    }
</style>
