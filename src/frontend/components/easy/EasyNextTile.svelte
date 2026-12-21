<script lang="ts">
    import type { ProjectShowRef } from "../../../types/Projects"
    import { cachedShowsData, showsCache } from "../../stores"
    import T from "../helpers/T.svelte"
    import { getCachedShow } from "../helpers/show"
    import Slide from "../slide/Slide.svelte"
    import { getItemChip, getItemName } from "./itemInfo"
    import type { FlowTarget } from "./nextTarget"

    // what 다음 will put on air: a still of the slide, or a tile with the type and name for everything that is not a plain slide
    export let target: FlowTarget | null
    export let items: ProjectShowRef[] = []
    /** true when there is nothing at all to start (empty playlist) */
    export let emptyPlaylist = false

    $: item = target ? items[target.itemIndex] : undefined
    $: slideTarget = target?.kind === "slide" && !target.partial ? target : null

    $: showId = slideTarget?.slide.id || ""
    $: layoutId = slideTarget?.slide.layout || ""
    $: currentShow = showId ? $showsCache[showId] : null
    $: layoutSlides = currentShow ? getCachedShow(showId, layoutId, $cachedShowsData)?.layout || [] : []
    $: layoutSlide = slideTarget ? layoutSlides[slideTarget.slide.index ?? -1] : null
    $: slide = layoutSlide && currentShow ? currentShow.slides?.[layoutSlide.id] : null
</script>

<div class="tile">
    {#if slideTarget && slide && layoutSlide && currentShow}
        <div class="still">
            {#key showId + layoutId + slideTarget.slide.index}
                <Slide {showId} {slide} show={currentShow} {layoutSlides} {layoutSlide} index={slideTarget.slide.index ?? 0} columns={1} noQuickEdit gridOnly centerPreview disableThumbnails={false} />
            {/key}
        </div>
    {:else if target?.kind === "slide"}
        <p class="note"><T id="easy.next_step" /></p>
    {:else if target?.kind === "loading"}
        <p class="note"><T id="easy.next_loading" /></p>
    {:else if target?.kind === "pdf"}
        <span class="chip"><T id="easy.chip_pdf" /></span>
        <strong>{getItemName(item)}</strong>
        <span class="page">{target.page + 1} / {target.pages}</span>
    {:else if target?.kind === "item"}
        <span class="chip">{getItemChip(item)}</span>
        <strong>{getItemName(item)}</strong>
    {:else}
        <p class="note"><T id={emptyPlaylist ? "easy.next_empty_playlist" : "easy.next_none"} /></p>
    {/if}
</div>

<style>
    .tile {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
        padding: 12px;
        text-align: center;
        color: white;
        overflow: hidden;
    }
    .still {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
    }
    /* the thumbnail is the picture only: no group label under it */
    .still :global(.main) {
        width: 100% !important;
    }
    .still :global(.label) {
        display: none;
    }
    .still :global(.slide) {
        border: none;
    }
    strong {
        font-size: 1.5em;
        max-width: 90%;
    }
    .chip {
        padding: 2px 10px;
        border-radius: 6px;
        background-color: var(--primary-lighter);
        font-weight: 700;
        font-size: 0.85em;
    }
    .page {
        opacity: 0.7;
    }
    .note {
        opacity: 0.6;
        font-size: 1.05em;
    }
</style>
