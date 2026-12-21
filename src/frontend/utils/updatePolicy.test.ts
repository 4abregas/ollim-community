import { describe, expect, it } from "vitest"
import { INSTALL_INTENT_MS, armInstallIntent, canShowStartupUpdatePopup, consumeInstallIntent, disarmInstallIntent, formatReleaseNotes, isOnAir } from "./updatePolicy"

describe("update policy", () => {
    it("on air when streaming, an output window is visible or an output shows content", () => {
        expect(isOnAir({ streaming: false, outputDisplay: false, outputHasContent: false })).toBe(false)
        expect(isOnAir({ streaming: true, outputDisplay: false, outputHasContent: false })).toBe(true)
        expect(isOnAir({ streaming: false, outputDisplay: true, outputHasContent: false })).toBe(true)
        expect(isOnAir({ streaming: false, outputDisplay: false, outputHasContent: true })).toBe(true)
    })

    it("the startup popup waits for a quiet, empty screen", () => {
        expect(canShowStartupUpdatePopup({ onAir: false, activePopup: null, alertEnabled: true })).toBe(true)
        expect(canShowStartupUpdatePopup({ onAir: true, activePopup: null, alertEnabled: true })).toBe(false)
        expect(canShowStartupUpdatePopup({ onAir: false, activePopup: "initialize", alertEnabled: true })).toBe(false)
        expect(canShowStartupUpdatePopup({ onAir: false, activePopup: "alert", alertEnabled: true })).toBe(false)
        expect(canShowStartupUpdatePopup({ onAir: false, activePopup: null, alertEnabled: false })).toBe(false)
    })

    it("formats release notes as plain bullets", () => {
        expect(formatReleaseNotes("- 가\r\n- 나\n다")).toBe("• 가\n• 나\n다")
        expect(formatReleaseNotes("")).toBe("")
    })

    it("the install intent is used once and expires", () => {
        expect(consumeInstallIntent(1000)).toBe(false)
        armInstallIntent(1000)
        expect(consumeInstallIntent(1000 + 5)).toBe(true)
        expect(consumeInstallIntent(1000 + 6)).toBe(false)
        armInstallIntent(1000)
        expect(consumeInstallIntent(1000 + INSTALL_INTENT_MS + 1)).toBe(false)
        armInstallIntent(1000)
        disarmInstallIntent()
        expect(consumeInstallIntent(1001)).toBe(false)
    })
})
