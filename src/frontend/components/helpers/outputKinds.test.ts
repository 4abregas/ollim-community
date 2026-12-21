import { describe, expect, it } from "vitest"
import { canDeleteOutput, compareOutputsForDisplay, getMultiviewBlockReason, getMultiviewEligibleIds, getMultiviewGrid, getMultiviewSourceIds, getOutputKind, isAudienceOutput, isMultiviewOutput, isStageScreen } from "./outputKinds"

const out = (extra: any = {}) => ({ enabled: true, active: true, ...extra }) as any

describe("output kinds", () => {
    it("tells audience, stage and multiview apart", () => {
        expect(getOutputKind(out())).toBe("audience")
        expect(getOutputKind(out({ stageOutput: "layout" }))).toBe("stage")
        expect(getOutputKind(out({ multiview: { outputs: [] } }))).toBe("multiview")
        expect(getOutputKind(undefined)).toBe("audience")
    })

    it("a multiview screen is neither audience nor stage", () => {
        const mv = out({ multiview: { outputs: ["a"] } })
        expect(isMultiviewOutput(mv)).toBe(true)
        expect(isAudienceOutput(mv)).toBe(false)
        expect(isStageScreen(mv)).toBe(false)
        expect(isAudienceOutput(out())).toBe(true)
        expect(isAudienceOutput(out({ stageOutput: "x" }))).toBe(false)
        expect(isStageScreen(out({ stageOutput: "x" }))).toBe(true)
    })

    it("lists eligible outputs: never itself or another multiview, live output last", () => {
        const outputs = { live: out({ invisible: true, rtmp: true }), stage: out({ stageOutput: "s" }), a: out(), mv: out({ multiview: { outputs: [] } }), mv2: out({ multiview: { outputs: [] } }), b: out() }
        expect(getMultiviewEligibleIds(outputs, "mv")).toEqual(["a", "b", "stage", "live"])
    })

    it("without a saved list every output is shown, new ones included; a saved list is explicit", () => {
        const outputs: any = { a: out({ name: "A" }), mv: out({ multiview: { showNames: true } }) }
        expect(getMultiviewSourceIds(outputs, "mv")).toEqual(["a"])
        outputs.b = out({ name: "B" })
        expect(getMultiviewSourceIds(outputs, "mv")).toEqual(["a", "b"])
        outputs.mv.multiview.outputs = ["a"]
        outputs.c = out({ name: "C" })
        expect(getMultiviewSourceIds(outputs, "mv")).toEqual(["a"])
    })

    it("orders like the cards: audience by name, stage, hidden live output last", () => {
        const list = [out({ name: "Live", invisible: true, rtmp: true }), out({ name: "Stage", stageOutput: "s" }), out({ name: "회중 화면 10" }), out({ name: "회중 화면 2" })]
        expect([...list].sort(compareOutputsForDisplay).map((a: any) => a.name)).toEqual(["회중 화면 2", "회중 화면 10", "Stage", "Live"])
    })

    it("an audience output can become multiview only with another visible audience output", () => {
        const base: any = { a: out(), b: out() }
        expect(getMultiviewBlockReason(base, "a")).toBeNull()
        expect(getMultiviewBlockReason({ a: out(), live: out({ invisible: true, rtmp: true }) }, "a")).toBe("last_audience")
        expect(getMultiviewBlockReason({ a: out(), b: out({ enabled: false }) }, "a")).toBe("last_audience")
        expect(getMultiviewBlockReason({ a: out(), s: out({ stageOutput: "x" }) }, "a")).toBe("last_audience")
        expect(getMultiviewBlockReason({ a: out(), b: out(), mv: out({ multiview: {} }) }, "mv")).toBe("unsupported")
        expect(getMultiviewBlockReason({ a: out({ ndi: true }), b: out() }, "a")).toBe("unsupported")
        expect(getMultiviewBlockReason({ a: out({ invisible: true }), b: out() }, "a")).toBe("unsupported")
        expect(getMultiviewBlockReason({ a: out({ rtmpData: { streaming: true } }), b: out() }, "a")).toBe("unsupported")
    })

    it("the last visible audience output cannot be deleted", () => {
        expect(canDeleteOutput({ a: out(), b: out() } as any, "a")).toBe(true)
        expect(canDeleteOutput({ a: out(), mv: out({ multiview: {} }) } as any, "a")).toBe(false)
        expect(canDeleteOutput({ a: out(), live: out({ invisible: true, rtmp: true }) } as any, "a")).toBe(false)
        expect(canDeleteOutput({ a: out(), mv: out({ multiview: {} }) } as any, "mv")).toBe(true)
        expect(canDeleteOutput({ a: out(), s: out({ stageOutput: "x" }) } as any, "s")).toBe(true)
    })

    it("keeps only chosen outputs that still exist", () => {
        const outputs = { a: out(), b: out(), mv: out({ multiview: { outputs: ["b", "deleted", "a", "mv"] } }) }
        expect(getMultiviewSourceIds(outputs, "mv")).toEqual(["a", "b"])
        expect(getMultiviewSourceIds({ x: out() }, "x")).toEqual([])
    })
})

describe("multiview grid", () => {
    it("picks the grid by count", () => {
        const g = (n: number) => getMultiviewGrid(n)
        expect(g(1)).toEqual({ cols: 1, rows: 1, shown: 1 })
        expect(g(2)).toEqual({ cols: 2, rows: 1, shown: 2 })
        expect(g(3)).toEqual({ cols: 2, rows: 2, shown: 3 })
        expect(g(4)).toEqual({ cols: 2, rows: 2, shown: 4 })
        expect(g(5)).toEqual({ cols: 3, rows: 2, shown: 5 })
        expect(g(6)).toEqual({ cols: 3, rows: 2, shown: 6 })
        expect(g(7)).toEqual({ cols: 3, rows: 3, shown: 7 })
        expect(g(9)).toEqual({ cols: 3, rows: 3, shown: 9 })
    })

    it("shows at most 9", () => {
        expect(getMultiviewGrid(12)).toEqual({ cols: 3, rows: 3, shown: 9 })
        expect(getMultiviewGrid(0).shown).toBe(0)
    })
})
