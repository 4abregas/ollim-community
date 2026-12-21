import { get, writable } from "svelte/store"
import { OUTPUT } from "../../../types/Channels"
import type { RtmpDestinationState } from "../../../types/Output"
import { createOutputAudioChannel } from "../../audio/routing/audioRoutingInit"
import { activePopup, activeRename, outputs, rtmpStatus } from "../../stores"
import { translateText } from "../../utils/language"
import { send } from "../../utils/request"
import { addOutput, checkFFmpeg, getFirstActiveOutput, startRtmpStreaming, stopRtmpStreaming } from "./output"
import { createDestination, hasStreamableDestination } from "./rtmpDestinations"

export const DEFAULT_STREAM_URL = "rtmp://a.rtmp.youtube.com/live2"

/** True while the live setup flow (possibly an FFmpeg download) is running: blocks a second setup. */
export const liveBusy = writable(false)
/** Setup popup state, kept outside the component because the FFmpeg confirm popup replaces it. */
export const liveDraft = writable({ url: DEFAULT_STREAM_URL, key: "" })
/** Translation key of the last setup problem, shown inside the setup popup. */
export const liveError = writable("")

/** The output used by the top bar live button: an RTMP output with a streamable destination (a streaming one first). */
export function getLiveOutputId(currentOutputs = get(outputs)): string {
    // a running stream is always found (even when its destinations were changed), so it can always be stopped
    const candidates = Object.entries(currentOutputs).filter(([_id, out]) => out.rtmp && (out.rtmpData?.streaming || hasStreamableDestination(out.rtmpData)))
    return (candidates.find(([_id, out]) => out.rtmpData?.streaming) || candidates[0])?.[0] || ""
}

/** Summarize the destination states of an output into one state for the button. */
export function getLiveState(outputId: string, status = get(rtmpStatus), currentOutputs = get(outputs)): RtmpDestinationState | "idle" {
    const output = currentOutputs[outputId]
    if (!output?.rtmpData?.streaming) return "idle"

    const states = (output.rtmpData.destinations || []).filter((d) => d.enabled && d.url).map((d) => status[outputId]?.[d.id]?.state || "connecting")
    if (states.includes("error")) return "error"
    if (states.includes("connecting") || states.includes("reconnecting")) return "connecting"
    return "live"
}

/** Same action as the toolbar 송출 button: open the setup, or start / stop the live output. */
export function toggleLive() {
    if (get(liveBusy)) return

    const liveOutputId = getLiveOutputId()
    if (!liveOutputId) {
        openLiveSetup()
        return
    }

    if (get(outputs)[liveOutputId]?.rtmpData?.streaming) stopRtmpStreaming(liveOutputId, true)
    else startLiveOutput(liveOutputId)
}

export function validateLiveInput(url: string, key: string): string {
    if (!/^rtmps?:\/\/\S+$/i.test(url.trim())) return "output.live_invalid_url"
    if (!key.trim()) return "output.live_key_required"
    return ""
}

export function openLiveSetup() {
    liveError.set("")
    activePopup.set("live_setup")
}

/** Full setup flow from the popup. On a problem the popup is (re)opened with the entered values and a message. */
export async function runLiveSetup(url: string, key: string) {
    if (get(liveBusy)) return

    const problem = validateLiveInput(url, key)
    liveDraft.set({ url, key })
    if (problem) {
        liveError.set(problem)
        return
    }

    liveBusy.set(true)
    liveError.set("")
    try {
        // this may show its own confirm popup (FFmpeg download), which replaces the setup popup
        if (!(await checkFFmpeg())) {
            liveError.set("output.live_ffmpeg_needed")
            activePopup.set("live_setup")
            return
        }

        // another click may have finished the setup while FFmpeg was being installed
        const existing = getLiveOutputId()
        if (existing) await startLiveOutput(existing)
        else await createLiveOutputAndStart(url.trim(), key.trim())

        liveDraft.set({ url: DEFAULT_STREAM_URL, key: "" })
        if (get(activePopup) === "live_setup") activePopup.set(null)
    } catch (err) {
        console.error("Live setup failed:", err)
        liveError.set("output.live_failed")
        activePopup.set("live_setup")
    } finally {
        liveBusy.set(false)
    }
}

/** Create an invisible RTMP output (same steps as creating an RTMP output in the output settings) and start streaming. */
async function createLiveOutputAndStart(url: string, key: string) {
    // look like the primary output
    const style = getFirstActiveOutput()?.style || ""

    const outputId = addOutput(false, style, false, translateText("output.live_output_name"))
    if (!outputId) throw new Error("no output created")
    activeRename.set(null) // don't start renaming the new output

    outputs.update((a) => {
        const out = a[outputId]
        out.name = translateText("output.live_output_name") // addOutput appends " 1" to a name that is still unique
        out.invisible = true
        out.rtmp = true
        out.enabled = true
        out.rtmpData = { ...(out.rtmpData || {}), destinations: [{ ...createDestination(), url, key }] }
        return a
    })

    // the streaming state has to be part of the CREATE message: the output window starts the stream from it
    startRtmpStreaming(outputId)
    send(OUTPUT, ["CREATE"], { id: outputId, ...get(outputs)[outputId] })
    createOutputAudioChannel(outputId)
}

/** Start streaming on an existing live output (enabling its window first if needed). */
export async function startLiveOutput(outputId: string) {
    const output = get(outputs)[outputId]
    if (!output) return

    if (!output.enabled) {
        outputs.update((a) => {
            a[outputId].enabled = true
            return a
        })
        startRtmpStreaming(outputId)
        send(OUTPUT, ["CREATE"], { id: outputId, ...get(outputs)[outputId] })
        return
    }

    startRtmpStreaming(outputId)
}
