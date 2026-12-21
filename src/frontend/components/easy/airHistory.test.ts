import { describe, expect, it } from "vitest"
import { createAirHistory, type AirSnapshot } from "./airHistory"

const slide = (id: string, index: number): AirSnapshot => ({ slide: { id, layout: "l", index }, background: null })
const empty: AirSnapshot = { slide: null, background: null }

describe("air history", () => {
    it("has nothing to go back to at first", () => {
        const h = createAirHistory()
        h.observe(slide("a", 0))
        expect(h.back()).toBeNull()
    })

    it("goes one step back and never toggles", () => {
        const h = createAirHistory()
        h.observe(empty)
        h.observe(slide("a", 0))
        h.observe(slide("a", 1))
        h.observe(slide("a", 2))

        const first = h.back()
        expect(first?.slide?.index).toBe(1)
        h.observe(first!) // the restore shows up as a change

        const second = h.back()
        expect(second?.slide?.index).toBe(0)
        h.observe(second!)

        const third = h.back()
        expect(third?.slide).toBeNull()
        h.observe(third!)
        expect(h.back()).toBeNull()
    })

    it("treats a new change after a restore as a new step", () => {
        const h = createAirHistory()
        h.observe(slide("a", 0))
        h.observe(slide("a", 1))
        const back = h.back()!
        h.observe(back)
        h.observe(slide("b", 0))
        expect(h.back()?.slide?.id).toBe("a")
    })

    it("ignores repeated identical states and is bounded", () => {
        const h = createAirHistory(3)
        h.observe(slide("a", 0))
        h.observe(slide("a", 0))
        expect(h.size).toBe(0)
        for (let i = 1; i < 10; i++) h.observe(slide("a", i))
        expect(h.size).toBe(3)
        expect(h.back()?.slide?.index).toBe(8)
    })

    it("tracks the background as part of the state", () => {
        const h = createAirHistory()
        h.observe(empty)
        h.observe({ slide: null, background: { type: "video", path: "/a.mp4" } })
        expect(h.back()?.background).toBeNull()
    })
})
