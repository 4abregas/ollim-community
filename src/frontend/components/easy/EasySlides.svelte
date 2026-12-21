<script lang="ts">
    import { activeProject, activeShow, outLocked, outputs, playerVideos, projects, shows, showsCache } from "../../stores"
    import T from "../helpers/T.svelte"
    import { selectProjectShow } from "../helpers/showActions"
    import Slides from "../show/Slides.svelte"
    import { getAirIndex, getPrimaryOutputId, hasPlayButton, playItem, resolveItemLayout } from "./easyFlow"
    import { getItemChip, getItemName } from "./itemInfo"
    import { getValidBrowsedIndex } from "./nextTarget"

    $: items = ($projects[$activeProject || ""]?.shows || []).map((a) => (a && typeof a === "object" ? a : { id: "", type: "section" as const }))
    $: browsedIndex = $activeProject ? getValidBrowsedIndex(items, $activeShow) : null
    $: item = browsedIndex !== null ? items[browsedIndex] : undefined
    $: type = item?.type || "show"

    $: out = $outputs[getPrimaryOutputId($outputs)]?.out
    $: airIndex = getAirIndex(items, out, browsedIndex, $showsCache)
    $: airItem = airIndex !== null ? items[airIndex] : undefined
    $: showNotice = airIndex !== null && airIndex !== browsedIndex && !!airItem

    $: title = item ? getItemName(item, $shows && $playerVideos) : ""
    // presentations get a play button only for a missing slide list: single-content items get the big tile
    $: single = !!item && hasPlayButton(item.type)
    $: playLabel = type === "video" || type === "player" || type === "audio" || type === "effect" ? "easy.play_now" : "easy.show_now"

    function play(e: MouseEvent) {
        ;(e.currentTarget as HTMLElement).blur()
        if (item && browsedIndex !== null) playItem(item, browsedIndex)
    }
    function goToAir() {
        if (airIndex !== null) selectProjectShow(airIndex)
    }
</script>

<div class="dock">
    <h5>
        <T id="easy.slides" />{#if title}{" · "}{title}{/if}
        <span><T id="easy.slides_hint" /></span>
    </h5>

    <div class="body">
        {#if showNotice}
            <div class="warn">
                <p><T id="easy.notice" replace={[getItemName(airItem, $shows), title]} /></p>
                <button on:click={goToAir}><T id="easy.notice_link" /></button>
            </div>
        {/if}

        {#if item && type === "show"}
            {#key `${item.id}_${browsedIndex}`}
                <div class="slides"><Slides showId={item.id} layout={resolveItemLayout(item, $showsCache)} projectIndex={browsedIndex ?? -1} easy /></div>
            {/key}
        {:else if single}
            <div class="single">
                <span class="chip">{getItemChip(item)}</span>
                <strong>{title}</strong>
                <button class="play" disabled={$outLocked} on:click={play}><T id={playLabel} /></button>
            </div>
        {:else if item && type === "section"}
            <div class="single section">
                <strong>{title}</strong>
                {#if item.notes}<p>{item.notes}</p>{/if}
            </div>
        {:else}
            <p class="empty"><T id="easy.slides_empty" /></p>
        {/if}
    </div>
</div>

<style>
    .dock {
        min-width: 0;
        min-height: 0;
        background-color: var(--primary);
        border: 1px solid var(--primary-lighter);
        border-radius: 8px;
        display: flex;
        flex-direction: column;
    }
    h5 {
        margin: 0;
        color: var(--text);
        padding: 7px 12px;
        font-size: 1em;
        background-color: var(--primary-darker);
        border-bottom: 1px solid var(--primary-lighter);
        border-radius: 8px 8px 0 0;
        display: flex;
        align-items: baseline;
        gap: 6px;
        white-space: nowrap;
        overflow: hidden;
    }
    h5 span {
        font-size: 0.8em;
        opacity: 0.6;
        font-weight: 400;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    .body {
        padding: 8px;
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
    }
    .slides {
        flex: 1;
        min-height: 0;
        position: relative;
        display: flex;
        flex-direction: column;
        overflow: hidden;
    }
    /* the slide on air: clearly marked green */
    .slides :global(.main.active) {
        outline-width: 4px !important;
        outline-offset: -2px;
    }
    .warn {
        margin-bottom: 8px;
        padding: 7px 10px;
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 0.9em;
        background-color: var(--primary-darker);
        border-left: 4px solid var(--icon-color);
        border-radius: 6px;
    }
    .warn p {
        flex: 1;
        min-width: 0;
    }
    .warn button {
        flex: none;
        margin-left: auto;
        padding: 3px 10px;
        font-weight: 600;
        font-size: 0.9em;
        white-space: nowrap;
        color: var(--text);
        background: none;
        border: 1px solid var(--primary-lighter);
        border-radius: 7px;
        cursor: pointer;
    }
    .warn button:hover {
        background-color: var(--hover);
    }

    .single {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 14px;
        text-align: center;
        background-color: #000;
        border-radius: 6px;
        padding: 16px;
        color: #fff;
        overflow: auto;
    }
    .single strong {
        font-size: 1.6em;
    }
    .single.section {
        background: var(--primary-darker);
        color: var(--text);
    }
    .chip {
        padding: 2px 10px;
        border-radius: 6px;
        background-color: var(--primary-lighter);
        font-weight: 700;
        font-size: 0.85em;
    }
    .play {
        padding: 10px 28px;
        font-size: 1.1em;
        font-weight: 700;
        color: var(--secondary-text, #1b1b1d);
        background-color: var(--secondary);
        border: none;
        border-radius: 10px;
        cursor: pointer;
    }
    .play:hover:not(:disabled) {
        filter: brightness(1.1);
    }
    .play:disabled {
        opacity: 0.4;
        cursor: default;
    }
    .empty {
        margin: auto;
        opacity: 0.6;
    }
</style>
