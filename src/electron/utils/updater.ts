import { app } from "electron"
import { spawnSync } from "child_process"
import fs from "fs"
import path from "path"
import { autoUpdater } from "electron-updater"
import { ToMain } from "../../types/IPC/ToMain"
import { sendToMain } from "../IPC/main"
import { RtmpStreamer } from "../streaming/RtmpStreamer"
import { areUpdateFilesOnFeedOrigin, canAutoInstall, isDeveloperIdSigned, isMacLocationUpdatable, normalizeReleaseNotes, resolveUpdateConfig, type UpdateCheckResult, type UpdateConfig } from "./updateLogic"

// Ollim online updates. The only update source is the church's own website: config/update.json `feedUrl`
// (dev-only override: env OLLIM_UPDATE_FEED). An empty address means no check, no network request, no UI.
// Upstream FreeShow (GitHub) is never a source: the provider is always "generic" and github hosts are rejected.

let config: UpdateConfig | null = null
let donate = false
/** The donate button of the About popup is shown only when config/update.json has `"donate": true` (set it once the website shows the donation section). */
export function isDonateEnabled(): boolean {
    return !!getUpdateConfig().downloadPage && donate
}
export function getUpdateConfig(): UpdateConfig {
    if (config) return config

    let file: any = {}
    try {
        file = JSON.parse(fs.readFileSync(path.join(app.getAppPath(), "config", "update.json"), "utf-8"))
    } catch (err) {
        console.info("No update config found, updates are off:", (err as Error).message)
    }

    config = resolveUpdateConfig(file, process.env.OLLIM_UPDATE_FEED, app.isPackaged)
    // dev-only override for tests: OLLIM_DONATE=1
    donate = file?.donate === true || (!app.isPackaged && process.env.OLLIM_DONATE === "1")
    return config
}

// Mac: Squirrel.Mac only replaces an app signed with a Developer ID, from a normal (writable, not translocated) location.
// NOTE: the Mac flow depends on electron-updater's MacUpdater internals (version pinned in package.json, re-check on every upgrade):
// - the native Squirrel feed URL is set (proxy server of the downloaded zip) BEFORE "update-downloaded" is dispatched, and
// - with autoInstallOnAppQuit = false MacUpdater makes no native check itself, so stageOnMac() is the only one.
// - once staged, quitAndInstall() is synchronous; macOS also installs a staged update on ANY quit (without relaunch).
let macSigned: boolean | null = null
function isMacSigned(): boolean {
    if (process.platform !== "darwin") return false
    if (macSigned !== null) return macSigned
    macSigned = false
    try {
        if (!app.isPackaged) return false
        // exe = <bundle>.app/Contents/MacOS/<name>
        const bundle = path.resolve(app.getPath("exe"), "..", "..", "..")
        if (!bundle.endsWith(".app") || !isMacLocationUpdatable(bundle)) return false
        // Squirrel replaces the bundle, so it needs write access to the bundle and its folder
        fs.accessSync(bundle, fs.constants.W_OK)
        fs.accessSync(path.dirname(bundle), fs.constants.W_OK)
        const res = spawnSync("codesign", ["-dv", "--verbose=2", bundle], { encoding: "utf-8", timeout: 10000 })
        // codesign prints to stderr
        macSigned = res.status === 0 && isDeveloperIdSigned(`${res.stdout || ""}\n${res.stderr || ""}`)
    } catch (err) {
        console.warn("Could not read the app signature:", (err as Error)?.message || err)
        macSigned = false
    }
    return macSigned
}
function autoInstallPossible() {
    return canAutoInstall(process.platform, isMacSigned())
}

// Mac: let Squirrel.Mac fetch the downloaded zip (from electron-updater's local proxy) right after the download, so that
// quitAndInstall() later is instant. Without this MacUpdater only starts fetching inside quitAndInstall(), and the app
// (which closes and exits right after) would be gone before Squirrel has the update.
// One attempt at a time: a retry joins the running one (no second native check). After the timeout the listeners are gone,
// so a late native event of that old attempt is ignored.
let staging: Promise<boolean> | null = null
function stageOnMac(): Promise<boolean> {
    if (staging) return staging
    const attempt = new Promise<boolean>((resolve) => {
        const native = require("electron").autoUpdater
        let finished = false
        const done = (ok: boolean) => {
            if (finished) return
            finished = true
            clearTimeout(timer)
            native.removeListener("update-downloaded", onDone)
            native.removeListener("error", onError)
            resolve(ok)
        }
        const onDone = () => done(true)
        const onError = () => done(false)
        const timer = setTimeout(() => done(false), 10 * 60 * 1000)
        native.once("update-downloaded", onDone)
        native.once("error", onError)
        try {
            native.checkForUpdates()
        } catch {
            done(false)
        }
    })
    staging = attempt
    attempt.then(() => {
        if (staging === attempt) staging = null
    })
    return attempt
}

let ready = false
function setupUpdater(feedUrl: string) {
    if (ready) return
    ready = true

    // single Range requests only: the download host (tools/release/cloudflare/worker.js) does not answer multipart/byteranges
    autoUpdater.setFeedURL({ provider: "generic", url: feedUrl, useMultipleRangeRequest: false })
    autoUpdater.autoDownload = false
    // installing only happens when the user presses "restart" (after the normal save-on-close path)
    autoUpdater.autoInstallOnAppQuit = false
    autoUpdater.allowDowngrade = false
    autoUpdater.allowPrerelease = false
    // the dev override can check in an unpacked app (feed is set above); downloading in dev is not supported (it would need dev-app-update.yml)
    autoUpdater.forceDevUpdateConfig = !app.isPackaged
    autoUpdater.logger = { info: console.info, warn: console.warn, error: console.error, debug: () => {} } as any

    autoUpdater.on("download-progress", (p) => sendToMain(ToMain.UPDATE_STATE, { state: "progress", percent: Math.round(p.percent || 0) }))
    autoUpdater.on("update-downloaded", async () => {
        const version = availableVersion
        if (process.platform === "darwin" && !(await stageOnMac())) {
            downloading = false
            sendToMain(ToMain.UPDATE_STATE, { state: "error" })
            return
        }
        // a newer check finished while staging: this download is not the current one
        if (version !== availableVersion) {
            downloading = false
            return
        }
        downloaded = true
        downloadedVersion = version
        downloading = false
        sendToMain(ToMain.UPDATE_STATE, { state: "downloaded" })
    })
    autoUpdater.on("error", (err) => {
        console.warn("Update error:", err?.message || err)
        // while staging, the staging step reports the single error itself
        if (!downloading || staging) return
        downloading = false
        sendToMain(ToMain.UPDATE_STATE, { state: "error" })
    })
}

let downloading = false
let downloaded = false
let downloadedVersion = ""
let availableVersion = ""
let downloadsAllowed = false
let pendingInstall = false
let installStarted = false

/** Ask the website whether a newer version exists. `check: false` only reports whether updates are configured. */
export async function checkForUpdates(check = true): Promise<UpdateCheckResult> {
    const { feedUrl } = getUpdateConfig()
    if (!feedUrl) return { status: "off" }
    if (!check) return { status: "idle", donate: isDonateEnabled() }

    try {
        setupUpdater(feedUrl)
        const result = await autoUpdater.checkForUpdates()
        if (!result || !result.isUpdateAvailable) {
            availableVersion = ""
            return { status: "none", version: app.getVersion() }
        }

        const version = result.updateInfo.version
        // a different version than the one downloaded earlier: forget the old download
        if (version !== downloadedVersion) downloaded = false
        availableVersion = version
        // the feed may only point at files on its own website address; otherwise there is no in-app download (link only)
        downloadsAllowed = areUpdateFilesOnFeedOrigin(feedUrl, result.updateInfo as any, !app.isPackaged)
        if (!downloadsAllowed) console.warn("Update files are not on the update address, in-app download disabled")

        return {
            status: "available",
            version,
            notes: normalizeReleaseNotes(result.updateInfo.releaseNotes),
            canAutoInstall: autoInstallPossible() && downloadsAllowed
        }
    } catch (err) {
        // silent for the user (a church without internet must not see errors on startup)
        console.warn("Update check failed:", (err as Error)?.message || err)
        return { status: "error" }
    }
}

/** Windows and signed Mac builds: download the installer found by the last check. Progress goes to the main window. */
export async function downloadUpdate(): Promise<void> {
    if (!getUpdateConfig().feedUrl || !autoInstallPossible() || !downloadsAllowed || downloading) return
    // already downloaded: just tell the window again (otherwise it would stay at 0%)
    if (downloaded && downloadedVersion === availableVersion) return sendToMain(ToMain.UPDATE_STATE, { state: "downloaded" })
    // never use the church's connection (or CPU) while a stream is running
    if (RtmpStreamer.anyRunning()) return sendToMain(ToMain.UPDATE_STATE, { state: "busy" })

    downloading = true
    try {
        await autoUpdater.downloadUpdate()
    } catch (err) {
        console.warn("Update download failed:", (err as Error)?.message || err)
        if (downloading) sendToMain(ToMain.UPDATE_STATE, { state: "error" })
        downloading = false
    }
}

/** True when the downloaded installer matches the last checked version and nothing prevents installing now. */
export function canInstallNow(): boolean {
    return downloaded && downloadedVersion !== "" && downloadedVersion === availableVersion && autoInstallPossible() && !RtmpStreamer.anyRunning()
}

/**
 * The close request itself carries the install intent (Main.CLOSE_AND_INSTALL): arm only right before the window closes,
 * so a close that never happens can never leave the install armed.
 */
export function armInstall(): boolean {
    if (!canInstallNow()) return false
    pendingInstall = true
    return true
}

/**
 * Starts the installer once. Called from exitApp, window-all-closed and will-quit (whichever comes first, because the
 * process can end before exitApp finishes closing the output windows). Returns true when the installer took over.
 */
export function installPendingUpdate(): boolean {
    if (!pendingInstall || installStarted) return installStarted
    installStarted = true
    try {
        console.info("Starting the update installer for version", downloadedVersion)
        // (silent, run after install)
        autoUpdater.quitAndInstall(true, true)
        return true
    } catch (err) {
        console.error("Could not start the update installer:", err)
        installStarted = false
        pendingInstall = false
        return false
    }
}

/** Mac: after the installer took over, Squirrel terminates the app itself (it relaunches it); a hard exit would skip the relaunch. */
export function isMacInstallRunning(): boolean {
    return process.platform === "darwin" && installStarted
}
