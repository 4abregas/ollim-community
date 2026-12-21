import { describe, expect, it } from "vitest"
import { pickPrimaryOutputId } from "./primaryOutput"

const out = (name: string, extra: any = {}) => ({ name, enabled: true, active: true, ...extra }) as any

describe("primary output", () => {
    it("takes the first active visible audience output", () => {
        expect(pickPrimaryOutputId({ a: out("A", { active: false }), b: out("B") })).toBe("b")
    })

    it("falls back to the first visible audience output when none is active", () => {
        expect(pickPrimaryOutputId({ b: out("B", { active: false }), a: out("A", { active: false }) })).toBe("a")
    })

    it("never picks stage, multiview or the hidden live output", () => {
        const outputs = { s: out("S", { stageOutput: "x" }), m: out("M", { multiview: { outputs: [] } }), h: out("H", { invisible: true, rtmp: true }), p: out("P") }
        expect(pickPrimaryOutputId(outputs)).toBe("p")
        // only the hidden output left: same last-resort fallback as the existing output lookup
        expect(pickPrimaryOutputId({ s: outputs.s, m: outputs.m, h: outputs.h })).toBe("h")
        expect(pickPrimaryOutputId({ s: outputs.s, m: outputs.m })).toBe("")
    })
})
