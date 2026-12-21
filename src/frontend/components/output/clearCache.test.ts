import { describe, expect, it } from "vitest"
import { planRestore, updateAnnouncementCache } from "./clearCache"

const slide = (index: number) => ({ id: "ann", layout: "l", index })

describe("updateAnnouncementCache", () => {
    it("keeps whole-output and audio entries when only an announcement is live", () => {
        const cache = { a: { slide: { id: "s", index: 2 }, announcement: slide(0) }, playingAudioData: [{ path: "x.mp3" }], playingMetronome: true, announcements: { a: slide(0) } }
        const next = updateAnnouncementCache(cache, { b: slide(3) })
        expect(next.a.slide).toEqual({ id: "s", index: 2 })
        expect(next.a.announcement).toBeUndefined()
        expect(next.playingAudioData).toEqual([{ path: "x.mp3" }])
        expect(next.playingMetronome).toBe(true)
        expect(next.announcements).toEqual({ b: slide(3) })
    })

    it("creates a cache with only announcements when none exists", () => {
        expect(updateAnnouncementCache(null, { a: slide(1) })).toEqual({ announcements: { a: slide(1) } })
    })

    it("syncs the announcement of a whole snapshot", () => {
        const next = updateAnnouncementCache({ a: { slide: null, announcement: slide(0) } }, { a: slide(4) })
        expect(next.a.announcement).toEqual(slide(4))
    })
})

describe("planRestore", () => {
    it("restores the whole output when it was cached and is selected", () => {
        const plan = planRestore({ a: { slide: 1, announcement: slide(0) }, announcements: { a: slide(0) } }, ["a"], ["a"])
        expect(plan.full).toEqual(["a"])
        expect(plan.announcementOnly).toEqual({})
    })

    it("restores only the announcement of an output that was deselected at clear time but is selected now", () => {
        const plan = planRestore({ a: { slide: 1 }, announcements: { b: slide(2) } }, ["a", "b"], ["a", "b"])
        expect(plan.full).toEqual(["a"])
        expect(plan.announcementOnly).toEqual({ b: slide(2) })
    })

    it("restores the announcement when the whole snapshot is not restored (deselected now) or the output is gone", () => {
        const plan = planRestore({ a: { slide: 1 }, announcements: { a: slide(0), gone: slide(1) } }, [], ["a"])
        expect(plan.full).toEqual([])
        expect(plan.announcementOnly).toEqual({ a: slide(0) })
    })

    it("ignores audio keys as outputs", () => {
        const plan = planRestore({ playingAudioData: [1], playingMetronome: true }, ["playingAudioData"], ["playingAudioData"])
        expect(plan.full).toEqual([])
    })
})
