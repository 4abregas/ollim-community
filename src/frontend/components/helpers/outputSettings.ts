import { get } from "svelte/store"
import { OUTPUT } from "../../../types/Channels"
import type { Output, Outputs } from "../../../types/Output"
import { AudioAnalyser } from "../../audio/audioAnalyser"
import { checkPrimaryOutputRouting, createOutputAudioChannel, removeOutputAudioChannel } from "../../audio/routing/audioRoutingInit"
import { audioRouting, currentOutputSettings, ndiData, omtData, os, outputCache, outputState, outputs, playingVideos, popupData, selected, slideTimers, stageShows, styles, toggleOutputEnabled } from "../../stores"
import { newToast } from "../../utils/common"
import { translateText } from "../../utils/language"
import { confirmCustom, waitForPopupData } from "../../utils/popup"
import { send } from "../../utils/request"
import { keysToID, sortByName } from "./array"
import { history } from "./history"
import { ANNOUNCEMENTS_KEY } from "../output/clearCache"
import { syncAnnouncementTimers } from "./announcements"
import { VideoPlayer } from "../media/video/videoPlayer"
import { canDeleteOutput, getMultiviewBlockReason, isAudienceOutput } from "./outputKinds"
import { addOutput, checkFFmpeg, enableStageOutput, getAllOutputs, refreshOut, toggleOutputs } from "./output"

// shared by Settings > Output (OutputsTabs) and the 출력 page

/** Update one value of an output and tell the output window about options that are fixed when the window is created. The only copy: Settings > Output and the 출력 page both use it. */
export function updateOutput(key: string, value: any, outputId: string) {
    if (!outputId || !get(outputs)[outputId]) return

    if (key === "style") setTimeout(refreshOut)

    outputs.update((a: any) => {
        const out = a[outputId]
        if (!out) return a

        // Update value
        if (key.includes(".")) {
            const [p1, p2] = key.split(".")
            out[p1][p2] = value
            if (p2 === "lines" && !Number(value)) delete out[p1][p2]
        } else {
            out[key] = value
        }

        if (key === "enabled") {
            if (value) {
                enableOutput(out)
            } else {
                send(OUTPUT, ["REMOVE"], { id: outputId })
                out.hideFromPreview = false

                ndiData.update((n) => {
                    delete n[outputId]
                    return n
                })
                omtData.update((n) => {
                    delete n[outputId]
                    return n
                })

                AudioAnalyser.recorderDeactivate()
            }
        }

        const captureTypeKeys = ["blackmagic", "ndi", "omt", "webrtc", "rtmp"]
        // macOS: always on top outputs are a different window type (panel)
        const macWindowType = key === "alwaysOnTop" && get(os).platform === "darwin"
        if (out.enabled && (captureTypeKeys.includes(key) || key === "transparent" || key === "invisible" || macWindowType)) {
            if (value && captureTypeKeys.includes(key)) newToast("toast.output_capture_enabled")
            // Recreate window for options fixed at creation
            send(OUTPUT, ["CREATE"], { id: outputId, ...out })
        } else if (out.enabled && key === "alwaysOnTop") {
            send(OUTPUT, ["SET_VALUE"], { id: outputId, key, value })
        }

        return a
    })

    async function enableOutput(out: any) {
        if (out.rtmp) await checkFFmpeg()
        send(OUTPUT, ["CREATE"], { ...out, id: outputId })
        AudioAnalyser.recorderActivate()
    }
}

/** Show or hide one output window. Auto positioning follows the same rule as the 회중 / 스테이지 buttons (toggleOutputGroup). */
export function toggleOutputWindow(outputId: string, state: boolean) {
    const enabled = Object.values(get(outputs)).filter((a) => a.enabled)
    const autoPosition = enabled.length === 1 && !enabled[0].forcedResolution?.width
    toggleOutputs([outputId], { state, autoPosition })
}

/** The disable rule of the "enabled" switch in Settings > Output: the last active audience output and a running stream cannot be switched off. */
export function canDisableOutput(output: Output | undefined): boolean {
    if (!output) return false
    const activeOutputs = Object.values(get(outputs)).filter((a) => isAudienceOutput(a) && a.enabled && a.active === true)
    if (isAudienceOutput(output) && output.enabled && activeOutputs.length < 2) return false
    if (output.enabled && (output.webrtcData?.streaming || output.rtmpData?.streaming)) return false
    return true
}

/** Delete an output (same as the context menu of Settings > Output, with its undo history), staying on the 출력 page. Asks first when its window is shown. */
export async function deleteOutput(outputId: string) {
    const output = get(outputs)[outputId]
    if (!output) return
    if (output.rtmpData?.streaming || output.webrtcData?.streaming) return
    // the last visible audience screen stays (slides always need one)
    if (!canDeleteOutput(get(outputs), outputId)) return

    const shown = get(outputState).find((a) => a.id === outputId)?.active === true
    if (shown && !(await confirmCustom(translateText("popup.delete_show_confirmation")))) return

    history({ id: "UPDATE", newData: { id: outputId }, location: { page: "outputs", id: "settings_output" } })
    removeOutputAudioChannel(outputId)

    // select a normal card, not the hidden live output
    const first = getAllOutputs().find((a) => get(outputs)[a.id] && !(a.invisible && a.rtmp)) || getAllOutputs().find((a) => get(outputs)[a.id])
    currentOutputSettings.set(first?.id || "")
    selected.set({ id: null, data: [] })
}

/** Name of a new multiview screen: "모아 보기 화면" (numbered when taken). */
export function newMultiviewOutputName() {
    const base = translateText("controls.default_multiview_name")
    const names = Object.values(get(outputs)).map((a) => a.name)
    let n = 0
    while (names.includes(base + (n ? " " + n : ""))) n++
    return base + (n ? " " + n : "")
}

/** An audience output can become a multiview screen unless it is the hidden live output, has no window or a network output, is streaming, or is the only visible audience screen (slides always need one). */
export function canBecomeMultiview(outputId: string, updater: Outputs = get(outputs)): boolean {
    return getMultiviewBlockReason(updater, outputId) === null
}

/** Stop and forget everything an audience output was showing or playing (before it becomes a multiview screen, and when it comes back). */
function clearOutputContent(outputId: string) {
    // videos that only play on this output stop, the others just lose the link
    get(playingVideos)
        .filter((v) => v.linkedOutputIds?.length && v.linkedOutputIds.every((id) => id === outputId))
        .forEach((v) => VideoPlayer.stop(v.path))
    playingVideos.update((a) => {
        a.forEach((v) => {
            if (v.linkedOutputIds?.includes(outputId)) v.linkedOutputIds = v.linkedOutputIds.filter((id) => id !== outputId)
        })
        return a
    })

    get(slideTimers)[outputId]?.timer?.clear()

    // the restore cache must not bring the old content back later
    outputCache.update((cache) => {
        if (!cache) return cache
        delete cache[outputId]
        if (cache[ANNOUNCEMENTS_KEY]) delete cache[ANNOUNCEMENTS_KEY][outputId]
        return cache
    })

    outputs.update((a) => {
        if (a[outputId]) a[outputId].out = {}
        return a
    })
    // announcement loop timers follow the output data
    syncAnnouncementTimers()
}

/** Switch an output between audience and multiview. Stage screens keep their own creation path (they need a layout), so they are not converted. */
export function setOutputKind(outputId: string, kind: "audience" | "multiview") {
    const output = get(outputs)[outputId]
    if (!output || output.stageOutput) return
    if (kind === "multiview" ? !canBecomeMultiview(outputId) : !output.multiview) return

    // while it is still an audience output, clear it with the normal paths
    if (kind === "multiview") clearOutputContent(outputId)

    outputs.update((a) => {
        const out = a[outputId]
        if (!out) return a

        if (kind === "multiview") out.multiview = { showNames: true }
        else delete out.multiview
        out.out = {}
        return a
    })

    // audio routing: a multiview screen has no sound; an audience screen needs its channel back
    if (kind === "multiview") {
        audioRouting.update((a) => {
            if (!a) return a
            const input = `output_win_sub_${outputId}`
            return { ...a, connections: a.connections.filter((c) => c.from !== input && c.to !== input) }
        })
    }
    if (kind === "audience") {
        audioRouting.update((a) => {
            const input = `output_win_sub_${outputId}`
            if (!a || a.connections.some((c) => c.from === input && c.to === "main")) return a
            return { ...a, connections: [...a.connections, { from: input, to: "main" }] }
        })
    }
    checkPrimaryOutputRouting()
}

/** Change what a multiview screen shows. */
export function updateMultiview(outputId: string, patch: { outputs?: string[]; showNames?: boolean }) {
    outputs.update((a) => {
        const out = a[outputId]
        if (!out?.multiview) return a
        out.multiview = { ...out.multiview, ...patch }
        return a
    })
}

/** Name of a new stage output: "스테이지 화면" (numbered when taken); the layout is shown separately. */
export function newStageOutputName() {
    const base = translateText("controls.default_stage_output_name")
    const names = Object.values(get(outputs)).map((a) => a.name)
    let n = 0
    while (names.includes(base + (n ? " " + n : ""))) n++
    return base + (n ? " " + n : "")
}

/** The "new output" flow of Settings > Output: popups for type / style / layout / output type, then the output is created and set up. */
export async function createOutput(options: { skipPopup?: boolean; currentOutputId?: string } = {}) {
    const skipPopup = !!options.skipPopup
    const stageLayouts = keysToID(get(stageShows))

    // input type (normal/stage/multiview)
    const type = !skipPopup ? await waitForPopupData("choose_output_input") : "normal"
    if (!type) return

    // multiview screen: no style, no network output type; it is a window that shows the other outputs
    if (type === "multiview") {
        return addOutput(false, "", true, newMultiviewOutputName(), true)
    }

    // data (style/layout)
    let styleId = ""
    let stageId = ""
    if (type === "stage") {
        const sorted = sortByName(stageLayouts)
        const firstId = sorted[0]?.id || ""
        stageId = stageLayouts.length > 1 ? (await waitForPopupData("select_stage_layout")) || firstId : firstId
    } else if (Object.keys(get(styles)).length && !skipPopup) {
        popupData.set({ outputId: options.currentOutputId || get(currentOutputSettings), skip: true })
        styleId = await waitForPopupData("select_style")
    }

    // output type (local/network)
    let setup = { localType: "window", networkType: "" }
    if (!skipPopup) setup = (await waitForPopupData("choose_output_type")) || setup
    const { localType, networkType } = setup

    // FFmpeg check for RTMP
    if (networkType === "rtmp" && !(await checkFFmpeg())) return

    // create
    let outputId = ""
    if (type === "stage") {
        toggleOutputEnabled.set(true) // disable preview output transitions (to prevent visual svelte bug)
        outputId = enableStageOutput({ stageOutput: stageId, name: newStageOutputName() })
    } else {
        let name = ""
        if (networkType && !localType) {
            if (networkType === "ndi") name = "NDI"
            else if (networkType === "omt") name = "OMT"
            else if (networkType === "webrtc") name = "WebRTC"
            else if (networkType === "rtmp") name = "RTMP"
        }

        outputId = addOutput(false, styleId, false, name)
    }

    // apply settings
    if (!skipPopup) {
        if (localType !== "window") {
            updateOutput("invisible", true, outputId)
            if (!localType && (networkType === "ndi" || networkType === "omt")) updateOutput("transparent", true, outputId)
        }

        if (localType === "blackmagic") updateOutput("blackmagic", true, outputId)
        if (networkType === "ndi") updateOutput("ndi", true, outputId)
        else if (networkType === "omt") updateOutput("omt", true, outputId)
        else if (networkType === "webrtc") updateOutput("webrtc", true, outputId)
        else if (networkType === "rtmp") updateOutput("rtmp", true, outputId)

        updateOutput("enabled", true, outputId)

        if (networkType) createOutputAudioChannel(outputId)
        else checkPrimaryOutputRouting()
    }

    return outputId
}
