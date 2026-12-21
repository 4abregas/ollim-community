import { describe, expect, it } from "vitest"
import { defaultThemes } from "../components/settings/tabs/defaultThemes"
import { upgradeDefaultTheme, upgradeOutputColors } from "./upgradeColors"

const oldDefault = () => ({
    name: "default",
    default: true,
    font: { family: "Custom", size: "1.2em" },
    colors: {
        primary: "#242832",
        "primary-lighter": "#2f3542",
        "primary-darker": "#191923",
        "primary-darkest": "#12121c",
        text: "#f0f0ff",
        textInvert: "#131313",
        "secondary-text": "#f0f0ff",
        secondary: "#F0008C",
        "secondary-opacity": "rgba(240, 0, 140, 0.5)",
        hover: "rgb(255 255 255 / 0.05)",
        focus: "rgb(255 255 255 / 0.1)"
    }
})

describe("upgradeDefaultTheme", () => {
    it("replaces an untouched old default theme and keeps the font", () => {
        const themes: any = { default: oldDefault() }
        expect(upgradeDefaultTheme(themes)).toBe(true)
        expect(themes.default.colors).toEqual(defaultThemes.default.colors)
        expect(themes.default.font).toEqual({ family: "Custom", size: "1.2em" })
    })

    it("keeps colours the user changed", () => {
        const themes: any = { default: oldDefault() }
        themes.default.colors.primary = "#101010"
        expect(upgradeDefaultTheme(themes)).toBe(true)
        expect(themes.default.colors.primary).toBe("#101010")
        expect(themes.default.colors.secondary).toBe(defaultThemes.default.colors.secondary)
    })

    it("does nothing when the accent was recoloured or the theme is current", () => {
        const custom: any = { default: oldDefault() }
        custom.default.colors.secondary = "#00aa00"
        expect(upgradeDefaultTheme(custom)).toBe(false)
        expect(custom.default.colors.primary).toBe("#242832")

        const current: any = { default: JSON.parse(JSON.stringify(defaultThemes.default)) }
        expect(upgradeDefaultTheme(current)).toBe(false)
    })

    it("upgrades only the accent of the old light theme", () => {
        const light = JSON.parse(JSON.stringify(defaultThemes.light))
        light.colors.secondary = "#F0008C"
        light.colors["secondary-opacity"] = "rgb(230 52 156 / 0.5)"
        const themes: any = { light }
        expect(upgradeDefaultTheme(themes)).toBe(true)
        expect(themes.light.colors).toEqual(defaultThemes.light.colors)

        const edited: any = { light: JSON.parse(JSON.stringify(light)) }
        edited.light.colors.primary = "#ffffff"
        expect(upgradeDefaultTheme(edited)).toBe(false)
    })
})

describe("upgradeOutputColors", () => {
    it("converts only the old pink default colour", () => {
        const outputs: any = { a: { color: "#F0008C" }, b: { color: "#f0008c" }, c: { color: "#123456" }, d: {} }
        expect(upgradeOutputColors(outputs)).toBe(true)
        expect(outputs.a.color).toBe("#e0892b")
        expect(outputs.b.color).toBe("#e0892b")
        expect(outputs.c.color).toBe("#123456")
        expect(upgradeOutputColors(outputs)).toBe(false)
    })
})
