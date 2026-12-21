import { derived, readable } from "svelte/store"
import { outputs, rtmpStatus } from "../../stores"
import { getLiveOutputId, getLiveState } from "../helpers/liveStream"

export function formatElapsed(ms: number): string {
    const s = Math.floor(Math.max(0, ms) / 1000)
    const pad = (n: number) => n.toString().padStart(2, "0")
    return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
}

const now = readable(Date.now(), (set) => {
    const interval = setInterval(() => set(Date.now()), 1000)
    return () => clearInterval(interval)
})

/** The 송출 state shared by the 조작 dock and the status line (same source as the toolbar 송출 button). */
export const easyLive = derived([outputs, rtmpStatus, now], ([$outputs, $rtmpStatus, $now]) => {
    const outputId = getLiveOutputId($outputs)
    const output = $outputs[outputId]
    const streaming = !!output?.rtmpData?.streaming
    const state = getLiveState(outputId, $rtmpStatus, $outputs)
    const startedAt = output?.rtmpData?.startedAt || 0
    return {
        outputId,
        streaming,
        state,
        /** hh:mm:ss while the stream is really live */
        elapsed: streaming && state === "live" && startedAt ? formatElapsed($now - startedAt) : ""
    }
})
