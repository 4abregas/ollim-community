import type { OutSlide } from "../../../types/Show"

// Pure model of "what will 다음 / 이전 put on air" in the easy screen.
// It follows the ON-AIR flow (never the item that is only being browsed). The 다음 button executes exactly the target computed here,
// so the 다음 화면 preview cannot differ from what really goes on air.

export type FlowItem = {
    id: string
    type?: string
    layout?: string
    name?: string
    data?: any
    loop?: boolean
    muted?: boolean
    /** other ids the output may use for the same file (the located path of a moved media file / PDF) */
    altIds?: string[]
}

const idMatches = (item: FlowItem | undefined, id: string) => !!item && !!id && (item.id === id || !!item.altIds?.includes(id))

/** The browsed playlist index, only when `activeShow` really points at that item (the list may have changed since). */
export function getValidBrowsedIndex(items: FlowItem[], active: { id?: string; index?: number } | null | undefined): number | null {
    if (!active || typeof active.index !== "number") return null
    return items[active.index] && items[active.index].id === active.id ? active.index : null
}

export type OnAirInfo = {
    /** `out.slide` of the primary audience output */
    slide: OutSlide | null
    /** path / id of `out.background` of the primary audience output */
    backgroundId: string
}

export type FlowTarget =
    /** a slide of a presentation. `partial` = the step is only a part of a slide (lines / reveal) or cannot be shown as a still, so the preview shows no picture */
    | { kind: "slide"; itemIndex: number; slide: OutSlide; partial: boolean }
    /** another page of the PDF that is on air */
    | { kind: "pdf"; itemIndex: number; page: number; pages: number }
    /** a single-content item (video, YouTube, photo, camera, PDF start ...) */
    | { kind: "item"; itemIndex: number }
    /** the presentation is still being loaded: nothing can be shown yet */
    | { kind: "loading"; itemIndex: number }

export type FlowDirection = "next" | "previous"

export interface FlowContext {
    items: FlowItem[]
    onAir: OnAirInfo
    /** index of the browsed playlist item (`activeShow`), only used when nothing is on air */
    browsedIndex: number | null
    /** `special.nextItemOnLastSlide !== false` */
    nextItemOnLastSlide: boolean
    /** 공지 presentations are never on the slide layer: the flow skips them like the playlist next does */
    isAnnouncement: (item: FlowItem) => boolean
    /** next / previous slide of a presentation after `from` (`null` = from the start / from the end). `null` result = no slide (or the presentation cannot be loaded), `undefined` = not loaded yet */
    stepSlide: (item: FlowItem, from: OutSlide | null, direction: FlowDirection) => OutSlide | null | undefined
    /** true when the step is a whole slide that can be shown as a still picture (no style line splitting, no click / line reveal) */
    isPlainStep: (item: FlowItem, step: OutSlide) => boolean
}

const MEDIA_TYPES = ["image", "video", "player", "camera", "screen", "ndi"]

/** Items the next / previous flow can land on. Sections, overlays, effects, audio, folders and placeholders are skipped (they are started with their own button). */
export function isFlowType(type: string | undefined): boolean {
    const t = type || "show"
    return t === "show" || t === "pdf" || MEDIA_TYPES.includes(t)
}

/** Index of the playlist item that is on air now, or null. A presentation / PDF is on air through the slide layer, media through the background. If both match, the later item wins (a looping background video keeps the slide layer). */
export function findAirIndex(items: FlowItem[], onAir: OnAirInfo, browsedIndex: number | null): number | null {
    let slideIndex: number | null = null
    const slide = onAir.slide
    if (slide?.id && slide.id !== "temp") {
        const matches = (a: FlowItem | undefined) => idMatches(a, slide.id) && ((a?.type || "show") === "show" || a?.type === "pdf")
        if (typeof slide.projectIndex === "number" && matches(items[slide.projectIndex])) slideIndex = slide.projectIndex
        else if (browsedIndex !== null && matches(items[browsedIndex])) slideIndex = browsedIndex
        else {
            const found = items.findIndex(matches)
            slideIndex = found > -1 ? found : null
        }
    }

    let backgroundIndex: number | null = null
    if (onAir.backgroundId) {
        const matches = (a: FlowItem | undefined) => idMatches(a, onAir.backgroundId) && MEDIA_TYPES.includes(a?.type || "")
        if (browsedIndex !== null && matches(items[browsedIndex])) backgroundIndex = browsedIndex
        else {
            const found = items.findIndex(matches)
            backgroundIndex = found > -1 ? found : null
        }
    }

    if (slideIndex === null) return backgroundIndex
    if (backgroundIndex === null) return slideIndex
    return Math.max(slideIndex, backgroundIndex)
}

function slideTarget(ctx: FlowContext, itemIndex: number, step: OutSlide, from: OutSlide | null): FlowTarget {
    const item = ctx.items[itemIndex]
    const sameSlide = !!from && from.id === step.id && from.index === step.index && from.layout === step.layout
    return { kind: "slide", itemIndex, slide: { ...step, projectIndex: itemIndex }, partial: sameSlide || !ctx.isPlainStep(item, step) }
}

/** First thing to play when entering the playlist at `start`, walking in `step` direction (+1 / -1). */
function enter(ctx: FlowContext, start: number, step: 1 | -1, direction: FlowDirection): FlowTarget | null {
    for (let i = start; i >= 0 && i < ctx.items.length; i += step) {
        const item = ctx.items[i]
        if (!item || !isFlowType(item.type)) continue

        if ((item.type || "show") === "show") {
            if (ctx.isAnnouncement(item)) continue
            const first = ctx.stepSlide(item, null, direction)
            // not loaded yet: it is loaded when 다음 is pressed, so show that instead of skipping it
            if (first === undefined) return { kind: "loading", itemIndex: i }
            // empty presentation: nothing to show, go on
            if (!first) continue
            return slideTarget(ctx, i, first, null)
        }

        return { kind: "item", itemIndex: i }
    }
    return null
}

export function getFlowTarget(ctx: FlowContext, direction: FlowDirection): FlowTarget | null {
    const forward = direction === "next"
    const airIndex = findAirIndex(ctx.items, ctx.onAir, ctx.browsedIndex)

    // nothing on air: 다음 starts the browsed (or first) item, 이전 has nothing to go back to
    if (airIndex === null) {
        if (!forward) return null
        const start = ctx.browsedIndex !== null && ctx.items[ctx.browsedIndex] ? ctx.browsedIndex : 0
        return enter(ctx, start, 1, "next")
    }

    const item = ctx.items[airIndex]
    const airSlide = ctx.onAir.slide

    if ((item.type || "show") === "show" && airSlide && airSlide.id === item.id) {
        const step = ctx.stepSlide(item, airSlide, direction)
        if (step) return slideTarget(ctx, airIndex, step, airSlide)
    }

    if (item.type === "pdf" && airSlide?.type === "pdf" && idMatches(item, airSlide.id) && typeof airSlide.page === "number" && typeof airSlide.pages === "number") {
        const page = airSlide.page + (forward ? 1 : -1)
        if (page >= 0 && page < airSlide.pages) return { kind: "pdf", itemIndex: airIndex, page, pages: airSlide.pages }
    }

    // end (or start) of the item: move on to the neighbour item
    if (forward && !ctx.nextItemOnLastSlide) return null
    return enter(ctx, airIndex + (forward ? 1 : -1), forward ? 1 : -1, direction)
}
