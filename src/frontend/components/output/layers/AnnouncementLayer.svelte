<!-- 공지 layer: draws the slide of `out.announcement` above the slide layer, with the same slide renderer (SlideContent).
    Supported: slide items (text, images, shapes ...), the slide's own background colour and background image.
    Not supported: video backgrounds, audio, slide actions, style templates, line splitting and the metadata overlay. -->

<script lang="ts">
    import type { Styles } from "../../../../types/Settings"
    import type { OutBackground, OutSlide, Slide, SlideData } from "../../../../types/Show"
    import { media, showsCache, transitionData } from "../../../stores"
    import { clone } from "../../helpers/array"
    import { getExtension, getMediaType } from "../../helpers/media"
    import { getOutputTransitions } from "../../helpers/output"
    import { _show } from "../../helpers/shows"
    import Background from "./Background.svelte"
    import SlideContent from "./SlideContent.svelte"

    export let outputId: string
    export let outSlide: OutSlide | null = null
    export let currentStyle: Styles
    export let ratio = 1
    export let mirror = false
    export let preview = false
    export let styleIdOverride = ""

    let actualSlide: OutSlide | null = null
    let slideData: SlideData | null = null
    let currentSlide: Slide | null = null
    let background: OutBackground | null = null
    let color = ""

    // only refresh when the shown content really changes (not on every showsCache update)
    let cached = ""
    $: update(outSlide, $showsCache, $media)
    function update(out: OutSlide | null, _shows: any, _media: any) {
        if (!out?.id || out.index === undefined || !_show(out.id).get("settings")) {
            if (cached !== "") clear()
            return
        }

        const refs = _show(out.id).layouts([out.layout]).ref()[0] || []
        const ref = refs[out.index]
        if (!ref) {
            if (cached !== "") clear()
            return
        }

        const slide: Slide | null = _show(out.id).slides([ref.id]).get()[0] || null
        const newBackground = getBackground(out.id, refs, out.index, slide)
        const next = JSON.stringify({ out, data: ref.data || null, slide, background: newBackground })
        if (next === cached) return
        cached = next

        actualSlide = clone(out)
        slideData = clone(ref.data || null)
        currentSlide = clone(slide)
        background = newBackground
        color = slide?.settings?.color || ""
    }
    function clear() {
        cached = ""
        actualSlide = null
        slideData = null
        currentSlide = null
        background = null
        color = ""
    }

    // the slide's own background (layout background, else slide background image, else the last one set by an earlier slide) - images only
    function getBackground(showId: string, refs: any[], index: number, slide: Slide | null): OutBackground | null {
        const showMedia = _show(showId).get("media") || {}

        let path = ""
        const key = refs[index]?.data?.background || ""
        if (key && showMedia[key]?.path) path = showMedia[key].path
        else if (slide?.settings?.backgroundImage) path = slide.settings.backgroundImage
        else {
            refs.forEach((a, i) => {
                if (i > index || a.data?.disabled) return
                if (a.data?.actions?.clearBackground) path = ""
                else if (a.data?.background && showMedia[a.data.background]) {
                    path = showMedia[a.data.background].loop === false ? "" : showMedia[a.data.background].path || ""
                }
            })
        }

        if (!path || getMediaType(getExtension(path)) !== "image") return null
        return { id: path, path, type: "image" }
    }

    $: transition = getOutputTransitions(slideData, currentStyle?.transition, $transitionData, mirror && !preview)
    $: lines = actualSlide?.id ? { [actualSlide.id]: { start: null, end: null, clickRevealed: true } } : {}
</script>

{#if actualSlide}
    {#if color}
        <div class="color" style="background-color: {color};"></div>
    {/if}
    {#if background}
        <Background data={background} {outputId} transition={transition.media} {currentStyle} {ratio} {mirror} />
    {/if}
    <SlideContent {outputId} outSlide={actualSlide} isClearing={false} {slideData} {currentSlide} {currentStyle} animationData={{}} currentLineId={actualSlide.id} {lines} {ratio} {mirror} {preview} transition={transition.text} transitionEnabled={!mirror || preview} {styleIdOverride} />
{/if}

<style>
    .color {
        position: absolute;
        inset: 0;
    }
</style>
