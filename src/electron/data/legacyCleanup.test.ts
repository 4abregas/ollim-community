import fs from "fs"
import os from "os"
import path from "path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { cleanupLegacyLeftovers, findLegacyLeftovers } from "./legacyCleanup"

let root: string
let other: string

beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "ollim-cleanup-"))
    other = fs.mkdtempSync(path.join(os.tmpdir(), "ollim-outside-"))
})
afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true })
    fs.rmSync(other, { recursive: true, force: true })
})

const write = (...parts: string[]) => {
    const p = path.join(root, ...parts)
    fs.mkdirSync(path.dirname(p), { recursive: true })
    fs.writeFileSync(p, "x")
    return p
}

describe("legacy cloud/provider leftover cleanup", () => {
    it("deletes exactly the known leftovers and keeps everything else", () => {
        write("ACCESS.json")
        write("DRIVE_API_KEY.json")
        write("protected-cache", "abc")
        write("protected-cache", "sub", "def")
        write("cloud-cache", "team.zip")

        const keep = [write("settings.json"), write("cache_sync.json"), write("media-cache", "thumb.jpg"), write("shows", "a.show"), write("ACCESS.json.bak"), write("my-protected-cache", "x"), write("sub", "ACCESS.json")]

        const deleted = cleanupLegacyLeftovers([root])

        expect(deleted.map((p) => path.basename(p)).sort()).toEqual(["ACCESS.json", "DRIVE_API_KEY.json", "cloud-cache", "protected-cache"])
        for (const p of keep) expect(fs.existsSync(p)).toBe(true)
        expect(fs.existsSync(path.join(root, "ACCESS.json"))).toBe(false)
        expect(fs.existsSync(path.join(root, "protected-cache"))).toBe(false)
        expect(fs.existsSync(path.join(root, "cloud-cache"))).toBe(false)
    })

    it("is a no-op when nothing exists, with missing or duplicate roots", () => {
        expect(cleanupLegacyLeftovers([root, root, undefined, null, path.join(root, "missing")])).toEqual([])
        expect(findLegacyLeftovers([])).toEqual([])
    })

    it("does not follow symlinks out of the folder", () => {
        const outsideFile = path.join(other, "precious.txt")
        fs.writeFileSync(outsideFile, "keep")
        fs.symlinkSync(other, path.join(root, "protected-cache"))
        fs.mkdirSync(path.join(root, "cloud-cache"))
        fs.symlinkSync(other, path.join(root, "cloud-cache", "link"))

        cleanupLegacyLeftovers([root])

        expect(fs.existsSync(path.join(root, "protected-cache"))).toBe(false)
        expect(fs.existsSync(path.join(root, "cloud-cache"))).toBe(false)
        expect(fs.readFileSync(outsideFile, "utf8")).toBe("keep")
    })

    it("does not delete a folder named like a leftover file", () => {
        fs.mkdirSync(path.join(root, "ACCESS.json"))
        expect(cleanupLegacyLeftovers([root])).toEqual([])
        expect(fs.existsSync(path.join(root, "ACCESS.json"))).toBe(true)
    })
})
