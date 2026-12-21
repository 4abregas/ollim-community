import { describe, expect, it } from "vitest"
import { nextAnnouncementIndex } from "./announcementOrder"

const slides = (...disabled: boolean[]) => disabled.map((d) => ({ data: { disabled: d } }))

describe("nextAnnouncementIndex", () => {
    it("goes to the next slide", () => {
        expect(nextAnnouncementIndex(slides(false, false, false), 0)).toBe(1)
        expect(nextAnnouncementIndex(slides(false, false, false), 1)).toBe(2)
    })

    it("loops to the first slide after the last", () => {
        expect(nextAnnouncementIndex(slides(false, false, false), 2)).toBe(0)
    })

    it("skips disabled slides, also when looping", () => {
        expect(nextAnnouncementIndex(slides(false, true, false), 0)).toBe(2)
        expect(nextAnnouncementIndex(slides(true, false, false), 2)).toBe(1)
    })

    it("stays on a single slide and gives nothing for an empty or fully disabled list", () => {
        expect(nextAnnouncementIndex(slides(false), 0)).toBe(0)
        expect(nextAnnouncementIndex([], 0)).toBeNull()
        expect(nextAnnouncementIndex(slides(true, true), 0)).toBeNull()
    })

    it("starts at the first slide when nothing is current", () => {
        expect(nextAnnouncementIndex(slides(false, false), -1)).toBe(0)
    })
})
