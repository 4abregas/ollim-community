// Pure helpers for the online update feature (no electron imports, unit tested).

export interface UpdateConfig {
    /** Folder URL on the church's own website that holds latest.yml / latest-mac.yml and the installers. Empty = updates are off. */
    feedUrl: string
    /** Page opened in the browser where Mac / Linux users download the new installer. Falls back to feedUrl. */
    downloadPage: string
}

// Upstream FreeShow must never be an update source, whatever the config says.
const BLOCKED_HOSTS = ["github.com", "githubusercontent.com", "freeshow.app", "churchapps.org"]

function isLocalHost(host: string) {
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]"
}

/** A feed URL is accepted when it is https (http only for a local dev feed) and not an upstream host. */
export function isAllowedUrl(url: string, allowLocalHttp: boolean): boolean {
    if (!url) return false
    let parsed: URL
    try {
        parsed = new URL(url)
    } catch {
        return false
    }
    // "github.com." (trailing dot) is the same host
    const host = parsed.hostname.toLowerCase().replace(/\.+$/, "")
    if (BLOCKED_HOSTS.some((b) => host === b || host.endsWith("." + b))) return false
    if (parsed.protocol === "https:") return true
    return allowLocalHttp && parsed.protocol === "http:" && isLocalHost(host)
}

/**
 * Decide the effective update config.
 * - `fileConfig` is config/update.json.
 * - `envFeed` (OLLIM_UPDATE_FEED) is a dev-only override: it is ignored in packaged builds.
 */
export function resolveUpdateConfig(fileConfig: any, envFeed: string | undefined, packaged: boolean): UpdateConfig {
    const useEnv = !packaged && !!envFeed
    const rawFeed = String(useEnv ? envFeed : fileConfig?.feedUrl || "").trim()
    const rawPage = String(useEnv ? "" : fileConfig?.downloadPage || "").trim()
    const allowLocalHttp = !packaged

    if (!isAllowedUrl(rawFeed, allowLocalHttp)) return { feedUrl: "", downloadPage: "" }

    const feedUrl = rawFeed.endsWith("/") ? rawFeed : rawFeed + "/"
    const downloadPage = isAllowedUrl(rawPage, allowLocalHttp) ? rawPage : feedUrl
    return { feedUrl, downloadPage }
}

/**
 * Every file a feed asks us to download (`files[].url` and `path` of latest.yml) must resolve, against the feed address,
 * to https on the same origin as the feed. http is only accepted for localhost in the unpackaged dev override.
 */
export function areUpdateFilesOnFeedOrigin(feedUrl: string, info: { files?: { url?: string }[]; path?: string } | null | undefined, allowLocalHttp: boolean): boolean {
    let base: URL
    try {
        base = new URL(feedUrl)
    } catch {
        return false
    }
    if (base.protocol !== "https:" && !(allowLocalHttp && base.protocol === "http:" && isLocalHost(base.hostname.toLowerCase()))) return false

    const refs = [...(info?.files || []).map((f) => f?.url), info?.path].filter((a) => a !== undefined && a !== null) as string[]
    if (!refs.length) return false
    return refs.every((ref) => {
        try {
            return new URL(ref, base).origin === base.origin
        } catch {
            return false
        }
    })
}

/** True when `codesign -dv --verbose=2` output shows a Developer ID Application signature (not ad-hoc, not "Apple Development"). */
export function isDeveloperIdSigned(codesignOutput: string): boolean {
    if (!codesignOutput || /Signature=adhoc/i.test(codesignOutput)) return false
    return /^Authority=Developer ID Application:/m.test(codesignOutput) && /^TeamIdentifier=(?!not set)\S+/m.test(codesignOutput)
}

/** Pure path check: Squirrel.Mac cannot replace an app run from a disk image or App Translocation (write access is checked separately). */
export function isMacLocationUpdatable(appBundlePath: string): boolean {
    return !!appBundlePath && !appBundlePath.includes("/AppTranslocation/") && !appBundlePath.startsWith("/Volumes/")
}

/**
 * Windows: the NSIS installer can always be run by the program itself.
 * Mac: only a Developer ID signed app, running from a normal location (Squirrel.Mac refuses unsigned / ad-hoc apps).
 * Linux is not offered.
 */
export function canAutoInstall(platform: string, macSigned = false): boolean {
    if (platform === "win32") return true
    return platform === "darwin" && macSigned
}

/** electron-updater gives release notes as a string, a list of {version, note}, or nothing. */
export function normalizeReleaseNotes(raw: unknown): string {
    if (!raw) return ""
    if (typeof raw === "string") return raw.replace(/\r\n/g, "\n").trim()
    if (Array.isArray(raw)) {
        return raw
            .map((a: any) => (typeof a === "string" ? a : a?.note || ""))
            .filter(Boolean)
            .join("\n\n")
            .replace(/\r\n/g, "\n")
            .trim()
    }
    return ""
}

export type UpdateCheckResult =
    | { status: "off" } // no feed address: updates are completely disabled
    | { status: "idle"; donate?: boolean } // updates are available in principle but no check was requested (`donate`: show the donate button)
    | { status: "none"; version: string }
    | { status: "available"; version: string; notes: string; canAutoInstall: boolean }
    | { status: "error" }
