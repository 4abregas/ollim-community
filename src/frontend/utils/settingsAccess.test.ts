import { describe, expect, it } from "vitest"
import { getSettingsTabAccess, isSettingsBlocked, isSettingsTabHidden, withEffectiveSettingsAccess } from "./settingsAccess"

const tabs = ["general", "display_settings", "styles", "devices", "connection", "files", "profiles", "theme", "other"]
const allNone = { general: "none", display_settings: "none", styles: "none", connection: "none", files: "none", profiles: "none", theme: "none", other: "none" } // saved before the devices tab existed

describe("settings tab access", () => {
    it("keeps a profile with every old tab hidden blocked", () => {
        expect(isSettingsBlocked(allNone, tabs)).toBe(true)
        expect(isSettingsTabHidden(allNone, "devices")).toBe(true)
    })
    it("follows the output tab when devices is not set", () => {
        expect(getSettingsTabAccess({ display_settings: "none" }, "devices")).toBe("none")
        expect(getSettingsTabAccess({}, "devices")).toBeUndefined()
        expect(isSettingsTabHidden(undefined, "devices")).toBe(false)
    })
    it("an explicit devices value wins", () => {
        expect(getSettingsTabAccess({ display_settings: "none", devices: "write" }, "devices")).toBe("write")
        expect(isSettingsBlocked({ ...allNone, devices: "write" }, tabs)).toBe(false)
    })
    it("does not change other tabs and shows the effective value", () => {
        expect(getSettingsTabAccess({ styles: "none" }, "styles")).toBe("none")
        expect(withEffectiveSettingsAccess(allNone, tabs).devices).toBe("none")
    })
})
