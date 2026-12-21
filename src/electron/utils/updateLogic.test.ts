import { describe, expect, it } from "vitest"
import { areUpdateFilesOnFeedOrigin, canAutoInstall, isAllowedUrl, isDeveloperIdSigned, isMacLocationUpdatable, normalizeReleaseNotes, resolveUpdateConfig } from "./updateLogic"

describe("update config", () => {
    it("is off when the feed address is empty", () => {
        expect(resolveUpdateConfig({ feedUrl: "", downloadPage: "" }, undefined, true)).toEqual({ feedUrl: "", downloadPage: "" })
        expect(resolveUpdateConfig(undefined, undefined, true).feedUrl).toBe("")
    })

    it("adds a trailing slash and falls back to the feed as download page", () => {
        expect(resolveUpdateConfig({ feedUrl: "https://church.example/update" }, undefined, true)).toEqual({ feedUrl: "https://church.example/update/", downloadPage: "https://church.example/update/" })
        expect(resolveUpdateConfig({ feedUrl: "https://church.example/update/", downloadPage: "https://church.example/download" }, undefined, true).downloadPage).toBe("https://church.example/download")
    })

    it("never accepts upstream or insecure feeds", () => {
        expect(isAllowedUrl("https://github.com/ChurchApps/freeshow/releases", false)).toBe(false)
        expect(isAllowedUrl("https://api.github.com/x", true)).toBe(false)
        expect(isAllowedUrl("https://freeshow.app/", true)).toBe(false)
        expect(isAllowedUrl("http://church.example/", true)).toBe(false)
        expect(isAllowedUrl("http://church.example/", false)).toBe(false)
        expect(isAllowedUrl("http://localhost:8099/", false)).toBe(false)
        expect(isAllowedUrl("http://localhost:8099/", true)).toBe(true)
        expect(isAllowedUrl("not a url", true)).toBe(false)
        expect(resolveUpdateConfig({ feedUrl: "https://github.com/x" }, undefined, false).feedUrl).toBe("")
    })

    it("rejects a trailing-dot upstream host", () => {
        expect(isAllowedUrl("https://github.com./x", false)).toBe(false)
        expect(isAllowedUrl("https://api.github.com../x", false)).toBe(false)
        expect(isAllowedUrl("https://freeshow.app./", false)).toBe(false)
    })

    it("downloads must stay on the feed origin", () => {
        const feed = "https://church.example/ollim/"
        const info = (url: string, path = url) => ({ files: [{ url }], path })
        expect(areUpdateFilesOnFeedOrigin(feed, info("Ollim-1.7.1-x64.exe"), false)).toBe(true)
        expect(areUpdateFilesOnFeedOrigin(feed, info("https://church.example/other/a.exe"), false)).toBe(true)
        expect(areUpdateFilesOnFeedOrigin(feed, info("https://evil.example/a.exe"), false)).toBe(false)
        expect(areUpdateFilesOnFeedOrigin(feed, info("//evil.example/a.exe"), false)).toBe(false)
        expect(areUpdateFilesOnFeedOrigin(feed, info("http://church.example/a.exe"), false)).toBe(false)
        expect(areUpdateFilesOnFeedOrigin(feed, info("a.exe", "https://evil.example/a.exe"), false)).toBe(false)
        expect(areUpdateFilesOnFeedOrigin(feed, { files: [] }, false)).toBe(false)
        expect(areUpdateFilesOnFeedOrigin("http://127.0.0.1:8099/", info("a.exe"), true)).toBe(true)
        expect(areUpdateFilesOnFeedOrigin("http://127.0.0.1:8099/", info("a.exe"), false)).toBe(false)
        expect(areUpdateFilesOnFeedOrigin("http://127.0.0.1:8099/", info("http://127.0.0.1:9/a.exe"), true)).toBe(false)
    })

    it("the dev override is ignored in packaged builds", () => {
        expect(resolveUpdateConfig({ feedUrl: "" }, "http://localhost:8099", true).feedUrl).toBe("")
        expect(resolveUpdateConfig({ feedUrl: "https://church.example/u/" }, "http://localhost:8099", true).feedUrl).toBe("https://church.example/u/")
        expect(resolveUpdateConfig({ feedUrl: "" }, "http://localhost:8099", false).feedUrl).toBe("http://localhost:8099/")
    })
})

describe("update helpers", () => {
    it("only Windows installs by itself", () => {
        expect(canAutoInstall("win32")).toBe(true)
        expect(canAutoInstall("darwin")).toBe(false)
        expect(canAutoInstall("linux")).toBe(false)
    })

    it("normalizes release notes", () => {
        expect(normalizeReleaseNotes(undefined)).toBe("")
        expect(normalizeReleaseNotes("  - a\r\n- b \n")).toBe("- a\n- b")
        expect(normalizeReleaseNotes([{ version: "1", note: "x" }, { version: "2", note: "y" }])).toBe("x\n\ny")
    })
})

describe("mac auto install gate", () => {
    const signed = "Executable=/Applications/Ollim.app/Contents/MacOS/Ollim\nAuthority=Developer ID Application: Example Church (ABCDE12345)\nAuthority=Developer ID Certification Authority\nTeamIdentifier=ABCDE12345\n"
    it("recognises Developer ID signatures only", () => {
        expect(isDeveloperIdSigned(signed)).toBe(true)
        expect(isDeveloperIdSigned("Signature=adhoc\nTeamIdentifier=not set\n")).toBe(false)
        expect(isDeveloperIdSigned("Authority=Apple Development: Someone (XYZ)\nTeamIdentifier=ABCDE12345\n")).toBe(false)
        expect(isDeveloperIdSigned("Authority=Developer ID Application: X (A)\nTeamIdentifier=not set\n")).toBe(false)
        expect(isDeveloperIdSigned("")).toBe(false)
    })
    it("rejects translocated and mounted locations", () => {
        expect(isMacLocationUpdatable("/Applications/Ollim.app")).toBe(true)
        expect(isMacLocationUpdatable("/private/var/folders/x/AppTranslocation/ABC/d/Ollim.app")).toBe(false)
        expect(isMacLocationUpdatable("/Volumes/Ollim 1.7.0/Ollim.app")).toBe(false)
        expect(isMacLocationUpdatable("")).toBe(false)
    })
    it("decides by platform and signing", () => {
        expect(canAutoInstall("win32")).toBe(true)
        expect(canAutoInstall("darwin")).toBe(false)
        expect(canAutoInstall("darwin", false)).toBe(false)
        expect(canAutoInstall("darwin", true)).toBe(true)
        expect(canAutoInstall("linux", true)).toBe(false)
    })
})
