<script lang="ts">
    import { onMount } from "svelte"
    import { activeProject, activeShow, dictionary, outLocked, outputs, projects, shows, showsCache, special, styles } from "../../stores"
    import { translateText } from "../../utils/language"
    import { clearAll } from "../output/clear"
    import PreviewOutput from "../output/preview/PreviewOutput.svelte"
    import T from "../helpers/T.svelte"
    import { _show } from "../helpers/shows"
    import { airHistory, advance, getAirIndex, getPrimaryOutputId, goBackOnAir, peekFlowTarget, readAirSnapshot } from "./easyFlow"
    import { getItemName } from "./itemInfo"
    import EasyNextTile from "./EasyNextTile.svelte"
    import { getValidBrowsedIndex } from "./nextTarget"

    // the dependencies of everything computed from the stores below
    $: outputId = getPrimaryOutputId($outputs)
    $: out = $outputs[outputId]?.out
    $: items = ($projects[$activeProject || ""]?.shows || []).map((a) => (a && typeof a === "object" ? a : { id: "", type: "section" as const }))

    // what 다음 will do: recomputed whenever the on-air state, the playlist or a presentation changes
    function peek(direction: "next" | "previous", ..._dependencies: any[]) {
        return peekFlowTarget(direction)
    }
    $: nextTarget = peek("next", items, out, $showsCache, $shows, $activeShow, $special, $styles, $activeProject)
    $: hasPrevious = !!peek("previous", items, out, $showsCache, $shows, $activeShow, $special, $styles, $activeProject)

    // history for "이전에 표시한 화면으로" (starts empty every time this screen is shown)
    onMount(() => {
        airHistory.reset()
        airHistory.observe(readAirSnapshot())
    })
    $: if (out !== undefined || outputId) airHistory.observe(readAirSnapshot())
    let canGoBack = false
    $: canGoBack = (out, airHistory.canBack())

    // meta line: which item and which slide of it
    function slideInfo(id: string, layout: string | undefined, index: number | undefined, _updater: any = null) {
        if (!id || index === undefined || id === "temp") return ""
        const layoutId = layout || $showsCache[id]?.settings?.activeLayout || ""
        const total = _show(id).layouts([layoutId]).ref()[0]?.length || 0
        return total ? `${index + 1} / ${total}` : ""
    }

    $: airSlide = out?.slide || null
    $: browsedIndex = getValidBrowsedIndex(items, $activeShow)
    $: airIndex = getAirIndex(items, out, browsedIndex, $showsCache)
    $: airName = airSlide?.type === "pdf" ? airSlide.name || getItemName(items[airIndex ?? -1]) : airIndex !== null ? getItemName(items[airIndex]) : airSlide?.id === "temp" ? airSlide.name || "" : $shows[airSlide?.id || ""]?.name || ""
    $: airMeta = airSlide?.type === "pdf" && airSlide.pages ? `${(airSlide.page ?? 0) + 1} / ${airSlide.pages}` : slideInfo(airSlide?.id || "", airSlide?.layout, airSlide?.index, $showsCache)
    $: onAirNow = !!airSlide || !!out?.background

    $: nextName = nextTarget ? getItemName(items[nextTarget.itemIndex]) : ""
    $: nextMeta = nextTarget?.kind === "slide" && !nextTarget.partial ? slideInfo(nextTarget.slide.id, nextTarget.slide.layout, nextTarget.slide.index, $showsCache) : nextTarget?.kind === "pdf" ? `${nextTarget.page + 1} / ${nextTarget.pages}` : ""

    // screen size: both screens are 16:9 and as large as the free space allows
    let areaWidth = 0
    let areaHeight = 0
    const MIDDLE = 190
    const GAPS = 24 + 32
    const CAPTION = 32
    const META = 28
    $: columnWidth = Math.max(0, (areaWidth - MIDDLE - GAPS) / 2)
    $: screenWidth = Math.max(0, Math.min(columnWidth, ((areaHeight - 20 - CAPTION - META) * 16) / 9))

    function press(e: MouseEvent, action: () => void) {
        ;(e.currentTarget as HTMLElement).blur()
        action()
    }
</script>

<div class="up" bind:clientWidth={areaWidth} bind:clientHeight={areaHeight} style="--screen-width: {screenWidth}px;">
    <div class="mon next">
        <div class="cap"><strong><T id="easy.next_screen" /></strong><span><T id="easy.next_screen_hint" /></span></div>
        <div class="scr"><EasyNextTile target={nextTarget} {items} emptyPlaylist={!items.length} /></div>
        <div class="meta"><span><b>{nextName}</b></span><span>{nextMeta}</span></div>
    </div>

    <div class="mid">
        <button class="btn big" disabled={$outLocked} on:click={(e) => press(e, () => advance("next"))}>
            <span><T id="easy.next" /> ▶</span>
            <kbd>Space</kbd>
        </button>
        <button class="btn" disabled={$outLocked || !hasPrevious} on:click={(e) => press(e, () => advance("previous"))}>◀ <T id="easy.previous" /></button>
        <button class="btn sm" disabled={$outLocked || !canGoBack} on:click={(e) => press(e, goBackOnAir)}>↩ <T id="easy.go_back" /></button>
        <button class="btn" disabled={$outLocked} on:click={(e) => press(e, () => clearAll(true))}><T id="easy.clear" /></button>
    </div>

    <div class="mon now">
        <div class="cap">
            <strong><T id="easy.now_screen" /></strong>
            <em><i></i><T id="easy.on_air" /></em>
        </div>
        <div class="scr" title={translateText("easy.now_screen", $dictionary)}>
            {#if outputId}<PreviewOutput {outputId} />{/if}
        </div>
        <div class="meta"><span><b>{airName}</b></span><span>{onAirNow ? airMeta : ""}</span></div>
    </div>
</div>

<style>
    .up {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-columns: minmax(0, 1fr) 190px minmax(0, 1fr);
        gap: 12px;
        padding: 12px 16px 8px;
    }
    .mon {
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
    }
    .cap,
    .scr,
    .meta {
        width: var(--screen-width);
    }
    .cap {
        display: flex;
        align-items: baseline;
        gap: 10px;
        margin-bottom: 6px;
        height: 26px;
        white-space: nowrap;
        overflow: hidden;
    }
    .cap strong {
        font-size: 1.2em;
    }
    .cap span {
        font-size: 0.85em;
        opacity: 0.6;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    .cap em {
        font-style: normal;
        margin-left: auto;
        font-size: 0.85em;
        font-weight: 700;
        color: var(--status-live);
    }
    .cap em i {
        display: inline-block;
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: var(--status-live);
        margin-right: 6px;
    }
    .scr {
        position: relative;
        box-sizing: border-box;
        aspect-ratio: 16 / 9;
        background: #000;
        overflow: hidden;
    }
    .next .scr {
        border: 2px dashed var(--status-idle);
    }
    .now .scr {
        border: 3px solid var(--status-live);
        display: flex;
        align-items: center;
        justify-content: center;
    }
    .meta {
        margin-top: 6px;
        font-size: 0.9em;
        opacity: 0.85;
        display: flex;
        justify-content: space-between;
        gap: 10px;
        height: 22px;
        overflow: hidden;
        white-space: nowrap;
    }
    .meta b {
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .mid {
        display: flex;
        flex-direction: column;
        gap: 10px;
        justify-content: center;
        padding-top: 20px;
    }
    .btn {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        height: 50px;
        padding: 0 8px;
        font-size: 1em;
        font-weight: 600;
        line-height: 1.2;
        text-align: center;
        color: var(--text);
        background-color: var(--primary-darker);
        border: 1px solid var(--primary-lighter);
        border-radius: 10px;
        cursor: pointer;
    }
    .btn:hover:not(:disabled) {
        background-color: var(--hover);
    }
    .btn:disabled {
        opacity: 0.4;
        cursor: default;
    }
    .btn.big {
        flex-direction: column;
        gap: 6px;
        height: 96px;
        font-size: 1.5em;
        color: var(--secondary-text, #1b1b1d);
        background-color: var(--secondary);
        border-color: var(--secondary);
    }
    .btn.big:hover:not(:disabled) {
        filter: brightness(1.1);
        background-color: var(--secondary);
    }
    .btn kbd {
        font: 600 11px sans-serif;
        background: rgb(255 255 255 / 0.22);
        border-radius: 5px;
        padding: 2px 9px;
    }
    .btn.sm {
        height: 56px;
        font-size: 0.9em;
    }
</style>
