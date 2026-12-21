import { describe, expect, it } from "vitest"
import type { OutSlide } from "../../../types/Show"
import { findAirIndex, getFlowTarget, getValidBrowsedIndex, type FlowContext, type FlowItem } from "./nextTarget"

// presentations: id -> number of slides ("loaded" ones only)
function makeContext(items: FlowItem[], slides: { [id: string]: number }, options: Partial<FlowContext> & { airSlide?: OutSlide | null; backgroundId?: string } = {}): FlowContext {
    return {
        items,
        onAir: { slide: options.airSlide ?? null, backgroundId: options.backgroundId || "" },
        browsedIndex: null,
        nextItemOnLastSlide: true,
        isAnnouncement: (item) => item.data?.announcement === true,
        stepSlide: (item, from, direction) => {
            const count = slides[item.id]
            if (count === undefined) return undefined
            let index = from?.index ?? (direction === "next" ? -1 : count)
            index += direction === "next" ? 1 : -1
            if (index < 0 || index >= count) return null
            return { id: item.id, layout: "l", index }
        },
        isPlainStep: () => true,
        ...options
    }
}

const items: FlowItem[] = [
    { id: "a", type: "show" },
    { id: "sec", type: "section" },
    { id: "ann", type: "show", data: { announcement: true } },
    { id: "b", type: "show" },
    { id: "/v.mp4", type: "video" },
    { id: "empty" },
    { id: "/d.pdf", type: "pdf" },
    { id: "c", type: "show" }
]
const slides = { a: 3, ann: 2, b: 2, empty: 0, c: 1 }

describe("easy next target", () => {
    it("starts the browsed item when nothing is on air", () => {
        const ctx = makeContext(items, slides, { browsedIndex: 3 })
        expect(getFlowTarget(ctx, "next")).toEqual({ kind: "slide", itemIndex: 3, slide: { id: "b", layout: "l", index: 0, projectIndex: 3 }, partial: false })
        expect(getFlowTarget({ ...ctx, browsedIndex: null }, "next")).toMatchObject({ kind: "slide", itemIndex: 0 })
    })

    it("skips sections and announcements when nothing is on air and the browsed item is one", () => {
        const ctx = makeContext(items, slides, { browsedIndex: 1 })
        expect(getFlowTarget(ctx, "next")).toMatchObject({ kind: "slide", itemIndex: 3, slide: { id: "b", index: 0 } })
    })

    it("has no previous when nothing is on air", () => {
        expect(getFlowTarget(makeContext(items, slides), "previous")).toBeNull()
    })

    it("goes to the next slide of the on-air presentation, regardless of the browsed item", () => {
        const ctx = makeContext(items, slides, { airSlide: { id: "a", layout: "l", index: 0 }, browsedIndex: 3 })
        expect(getFlowTarget(ctx, "next")).toMatchObject({ kind: "slide", itemIndex: 0, slide: { id: "a", index: 1 } })
    })

    it("crosses to the first slide of the next item, skipping sections and announcements", () => {
        const ctx = makeContext(items, slides, { airSlide: { id: "a", layout: "l", index: 2 } })
        expect(getFlowTarget(ctx, "next")).toMatchObject({ kind: "slide", itemIndex: 3, slide: { id: "b", index: 0 } })
    })

    it("lands on a non-slide item after the last slide", () => {
        const ctx = makeContext(items, slides, { airSlide: { id: "b", layout: "l", index: 1 } })
        expect(getFlowTarget(ctx, "next")).toEqual({ kind: "item", itemIndex: 4 })
    })

    it("goes on after a playing video, skipping an empty presentation, and starts the PDF", () => {
        const ctx = makeContext(items, slides, { backgroundId: "/v.mp4" })
        expect(getFlowTarget(ctx, "next")).toEqual({ kind: "item", itemIndex: 6 })
    })

    it("pages through the PDF before moving on", () => {
        const pdf = { id: "/d.pdf", type: "pdf" as const, page: 0, pages: 2 }
        const ctx = makeContext(items, slides, { airSlide: pdf })
        expect(getFlowTarget(ctx, "next")).toEqual({ kind: "pdf", itemIndex: 6, page: 1, pages: 2 })
        const last = makeContext(items, slides, { airSlide: { ...pdf, page: 1 } })
        expect(getFlowTarget(last, "next")).toMatchObject({ kind: "slide", itemIndex: 7 })
        expect(getFlowTarget(last, "previous")).toEqual({ kind: "pdf", itemIndex: 6, page: 0, pages: 2 })
    })

    it("returns nothing after the last item", () => {
        const ctx = makeContext(items, slides, { airSlide: { id: "c", layout: "l", index: 0 } })
        expect(getFlowTarget(ctx, "next")).toBeNull()
    })

    it("respects nextItemOnLastSlide = false", () => {
        const ctx = makeContext(items, slides, { airSlide: { id: "a", layout: "l", index: 2 }, nextItemOnLastSlide: false })
        expect(getFlowTarget(ctx, "next")).toBeNull()
    })

    it("goes back to the last slide of the previous item", () => {
        const ctx = makeContext(items, slides, { airSlide: { id: "b", layout: "l", index: 0 } })
        expect(getFlowTarget(ctx, "previous")).toMatchObject({ kind: "slide", itemIndex: 0, slide: { id: "a", index: 2 } })
    })

    it("marks a step that cannot be shown as a still picture as partial", () => {
        const ctx = makeContext(items, slides, { airSlide: { id: "a", layout: "l", index: 0 }, isPlainStep: () => false })
        expect(getFlowTarget(ctx, "next")).toMatchObject({ kind: "slide", partial: true })
    })

    it("marks a repeated slide (line / reveal step) as partial", () => {
        const base = makeContext(items, slides, { airSlide: { id: "a", layout: "l", index: 1 } })
        const ctx = { ...base, stepSlide: () => ({ id: "a", layout: "l", index: 1, line: 2 }) }
        expect(getFlowTarget(ctx, "next")).toMatchObject({ kind: "slide", partial: true })
    })
})

describe("find on-air item", () => {
    it("uses the stored project index, then the browsed item, then the first match", () => {
        const dup: FlowItem[] = [{ id: "a" }, { id: "b" }, { id: "a" }]
        expect(findAirIndex(dup, { slide: { id: "a", projectIndex: 2 }, backgroundId: "" }, 0)).toBe(2)
        expect(findAirIndex(dup, { slide: { id: "a" }, backgroundId: "" }, 2)).toBe(2)
        expect(findAirIndex(dup, { slide: { id: "a" }, backgroundId: "" }, 1)).toBe(0)
        expect(findAirIndex(dup, { slide: { id: "x" }, backgroundId: "" }, null)).toBeNull()
    })

    it("prefers the later item when a slide and a media background are both on air", () => {
        expect(findAirIndex(items, { slide: { id: "a" }, backgroundId: "/v.mp4" }, null)).toBe(4)
    })
})

describe("loading, moved files, browsed index", () => {
    it("shows a loading target for a presentation that is not loaded instead of skipping it", () => {
        const ctx = makeContext(items, { a: 1, c: 1 }, { airSlide: { id: "a", layout: "l", index: 0 } })
        // b (index 3) is not in the slides map = not loaded
        expect(getFlowTarget(ctx, "next")).toEqual({ kind: "loading", itemIndex: 3 })
    })

    it("matches the on-air located path of a moved PDF / video to the playlist item", () => {
        const moved: FlowItem[] = [{ id: "/old/a.pdf", type: "pdf", altIds: ["/new/a.pdf"] }, { id: "/old/v.mp4", type: "video", altIds: ["/new/v.mp4"] }, { id: "b" }]
        expect(findAirIndex(moved, { slide: { id: "/new/a.pdf", type: "pdf", page: 0, pages: 3 }, backgroundId: "" }, null)).toBe(0)
        expect(findAirIndex(moved, { slide: null, backgroundId: "/new/v.mp4" }, null)).toBe(1)
        const ctx = makeContext(moved, slides, { airSlide: { id: "/new/a.pdf", type: "pdf", page: 0, pages: 3 } })
        expect(getFlowTarget(ctx, "next")).toEqual({ kind: "pdf", itemIndex: 0, page: 1, pages: 3 })
    })

    it("only trusts the browsed index when it points at the same item", () => {
        const list: FlowItem[] = [{ id: "a" }, { id: "b" }]
        expect(getValidBrowsedIndex(list, { id: "b", index: 1 })).toBe(1)
        expect(getValidBrowsedIndex(list, { id: "a", index: 1 })).toBeNull()
        expect(getValidBrowsedIndex(list, { id: "a", index: 5 })).toBeNull()
        expect(getValidBrowsedIndex(list, { id: "a" })).toBeNull()
        expect(getValidBrowsedIndex(list, null)).toBeNull()
    })
})
