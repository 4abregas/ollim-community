import { describe, expect, it } from "vitest"
import { getAccentTextColor } from "./color"

describe("getAccentTextColor", () => {
    it("uses dark text on the orange accent and light text on dark accents", () => {
        expect(getAccentTextColor("#e0892b")).toBe("#1b1b1d")
        expect(getAccentTextColor("#1a2a6c")).toBe("#f5f5f7")
        expect(getAccentTextColor("not a colour")).toBe("#1b1b1d")
    })
})
