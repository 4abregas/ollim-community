import { get, writable } from "svelte/store"
import { Main } from "../../types/IPC/Main"
import type { ToMainSendPayloads } from "../../types/IPC/ToMain"
import { ToMain } from "../../types/IPC/ToMain"
import { isOutCleared } from "../components/helpers/output"
import { requestMain, sendMain } from "../IPC/main"
import { activePopup, alertUpdates, outputDisplay, outputs, popupData, statusIndicator } from "../stores"
import { isMainWindow, newToast } from "./common"
import { armInstallIntent, canShowStartupUpdatePopup, isOnAir as isOnAirState } from "./updatePolicy"

export interface UpdateInfo {
    version: string
    notes: string
    canAutoInstall: boolean
    phase: "available" | "downloading" | "downloaded" | "error"
    /** why phase is "error": a running stream (busy) or a failed download */
    problem?: "busy" | "failed"
    percent: number
}

/** False while the program has no update address (config/update.json): then no update button or setting is shown. */
export const updatesEnabled = writable(false)
// the donate button of the About popup (config/update.json "donate": true)
export const donateEnabled = writable(false)
export const updateInfo = writable<UpdateInfo | null>(null)
export const updateChecking = writable(false)

/** A service is running (stream, visible output or shown content): never update then. */
export function isOnAir(): boolean {
    const all = Object.values(get(outputs))
    return isOnAirState({
        streaming: all.some((a) => a.rtmpData?.streaming || a.webrtcData?.streaming),
        outputDisplay: get(outputDisplay),
        outputHasContent: !isOutCleared()
    })
}

const STARTUP_DELAY_MS = 5000
let startupDone = false

/** Once after the settings are loaded: learn if updates are configured and (if the alert is on) look for a new version without blocking the start. */
export function startupUpdateCheck() {
    if (!isMainWindow() || startupDone) return
    startupDone = true

    // learn right away (no network) whether updates are configured, so a slow or failed check never hides the manual button
    requestMain(Main.UPDATE_CHECK, { check: false }).then((info) => {
        updatesEnabled.set(!!info && info.status !== "off")
        donateEnabled.set(!!info && info.status === "idle" && info.donate === true)
    })

    setTimeout(async () => {
        const alertEnabled = get(alertUpdates) !== false
        if (!alertEnabled) return
        const result = await requestMain(Main.UPDATE_CHECK, { check: true })
        if (!result || result.status !== "available") return

        // the popup comes by itself only on a quiet start; otherwise the next start asks again
        if (!canShowStartupUpdatePopup({ onAir: isOnAir(), activePopup: get(activePopup), alertEnabled })) return
        showUpdate(result)
    }, STARTUP_DELAY_MS)
}

/** "업데이트 확인" button: always answers (popup, up to date, or a failure message). */
export async function manualUpdateCheck() {
    if (get(updateChecking)) return
    updateChecking.set(true)
    const result = await requestMain(Main.UPDATE_CHECK, { check: true })
    updateChecking.set(false)

    if (!result || result.status === "error") return newToast("about.update_check_failed")
    if (result.status === "off" || result.status === "idle") return
    if (result.status === "none") return newToast("about.up_to_date")

    showUpdate(result)
}

function showUpdate(result: { version: string; notes: string; canAutoInstall: boolean }) {
    const current = get(updateInfo)
    // keep a download that is already running or finished for this version
    if (!current || current.version !== result.version || !result.canAutoInstall) updateInfo.set({ ...result, phase: "available", percent: 0 })
    popupData.set({ latestVersion: result.version })
    activePopup.set("new_update")
}

export function startUpdateDownload() {
    if (isOnAir()) return
    updateInfo.update((a) => (a ? { ...a, phase: "downloading", percent: 0 } : a))
    sendMain(Main.UPDATE_DOWNLOAD)
}

/** Windows: save everything through the normal close path; the close request itself carries the install intent. */
export async function restartToInstall() {
    if (isOnAir()) return
    const ok = await requestMain(Main.UPDATE_INSTALL)
    if (!ok) return updateInfo.update((a) => (a ? { ...a, phase: "error", problem: "failed" } : a))

    // an autosave in progress would make save() return without closing: wait for it first
    for (let i = 0; i < 75 && get(statusIndicator) === "saving"; i++) await new Promise((r) => setTimeout(r, 200))
    if (isOnAir()) return

    armInstallIntent()
    const { initializeClosing } = await import("./save")
    initializeClosing(true)
    // the intent expires by itself (updatePolicy); if nothing closed, the user can press the button again
}

export function openDownloadPage() {
    sendMain(Main.UPDATE_OPEN_PAGE)
}

export function openDonatePage() {
    sendMain(Main.UPDATE_OPEN_PAGE, { hash: "donate" })
}

export function receiveUpdateState(data: ToMainSendPayloads[ToMain.UPDATE_STATE]) {
    updateInfo.update((a) => {
        if (!a) return a
        if (data.state === "progress") return { ...a, phase: "downloading", percent: data.percent }
        if (data.state === "downloaded") return { ...a, phase: "downloaded", percent: 100, problem: undefined }
        return { ...a, phase: "error", problem: data.state === "busy" ? "busy" : "failed" }
    })
}
