// One-time startup cleanup of files that FreeShow's cloud sync and content providers (removed in Ollim)
// wrote into the app data folder. Only the exact names below are ever touched.
// Upstream evidence (FreeShow v1.6.7):
//  - ACCESS.json / DRIVE_API_KEY.json: `storeFilesData.ACCESS` / `.DRIVE_API_KEY` in src/electron/data/store.ts (portable: false -> app data folder)
//  - protected-cache/: PROTECTED_CACHE_DIR_NAME in src/electron/data/protected.ts (encrypted media of content providers)
//  - cloud-cache/: src/electron/cloud/ChurchAppsSyncManager.ts (join(app.getPath("userData"), "cloud-cache", `${teamId}.zip`))
// NOT touched: media-cache (thumbnails, still used), cache_sync.json (still used by utils/files.ts), and every user folder.

import fs from "fs"
import path from "path"

export const LEGACY_FILES = ["ACCESS.json", "DRIVE_API_KEY.json"]
export const LEGACY_FOLDERS = ["protected-cache", "cloud-cache"]

export type LegacyLeftover = { path: string; kind: "file" | "folder" }

/** Existing leftovers directly inside the given root folders (no recursion, no globbing, symlinked folders are not followed). */
export function findLegacyLeftovers(roots: (string | undefined | null)[]): LegacyLeftover[] {
    const result: LegacyLeftover[] = []
    const seenRoots = new Set<string>()

    for (const root of roots) {
        if (!root) continue
        const resolvedRoot = path.resolve(root)
        if (seenRoots.has(resolvedRoot)) continue
        seenRoots.add(resolvedRoot)

        for (const name of LEGACY_FILES) {
            const p = path.join(resolvedRoot, name)
            try {
                const stat = fs.lstatSync(p)
                if (stat.isFile() || stat.isSymbolicLink()) result.push({ path: p, kind: "file" })
            } catch {
                // missing
            }
        }

        for (const name of LEGACY_FOLDERS) {
            const p = path.join(resolvedRoot, name)
            try {
                const stat = fs.lstatSync(p)
                if (stat.isDirectory()) result.push({ path: p, kind: "folder" })
                // a symlink with this name is removed as a plain link (its target is left alone)
                else if (stat.isSymbolicLink()) result.push({ path: p, kind: "file" })
            } catch {
                // missing
            }
        }
    }

    return result
}

/** Deletes the leftovers. Never throws. Returns the deleted paths. */
export function cleanupLegacyLeftovers(roots: (string | undefined | null)[]): string[] {
    const deleted: string[] = []
    try {
        for (const item of findLegacyLeftovers(roots)) {
            try {
                // rmSync removes symlinks themselves and does not follow links inside a folder
                if (item.kind === "folder") fs.rmSync(item.path, { recursive: true, force: true })
                else fs.unlinkSync(item.path)
                deleted.push(item.path)
            } catch (err) {
                console.error("Could not delete leftover file from removed cloud/provider feature:", item.path, err)
            }
        }
        if (deleted.length) console.info("Deleted leftovers of removed cloud/provider features:", deleted)
    } catch (err) {
        console.error("Leftover cleanup failed:", err)
    }
    return deleted
}
