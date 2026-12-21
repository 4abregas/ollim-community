import type { Output, Outputs } from "../../../types/Output"

// The three kinds of output screen. Audience and stage are told apart by `stageOutput`; a multiview screen (모아 보기) has a `multiview` object.
// A multiview output is neither audience nor stage: slides, media, announcements, messages and the preview picker never target it.
// It only shows live mirrors of other outputs, so every place that filters outputs by kind must go through these helpers.

export type OutputKind = "audience" | "stage" | "multiview"
type KindFields = Pick<Output, "stageOutput" | "multiview">

export function isMultiviewOutput(output: KindFields | null | undefined): boolean {
    return !!output?.multiview
}

export function getOutputKind(output: KindFields | null | undefined): OutputKind {
    if (output?.multiview) return "multiview"
    return output?.stageOutput ? "stage" : "audience"
}

/** A screen that receives slides, media, announcements and messages. */
export function isAudienceOutput(output: KindFields | null | undefined): boolean {
    return getOutputKind(output) === "audience"
}

/** A screen with a stage layout. */
export function isStageScreen(output: KindFields | null | undefined): boolean {
    return getOutputKind(output) === "stage"
}

/** An audience output that really has a window and shows slides: enabled, not invisible (so never the hidden live output). */
export function isVisibleAudienceOutput(output: (KindFields & { enabled?: boolean; invisible?: boolean }) | null | undefined): boolean {
    return isAudienceOutput(output) && !!output?.enabled && !output?.invisible
}

const NETWORK_KEYS = ["ndi", "omt", "rtmp", "webrtc", "blackmagic"] as const

/** Why an audience output cannot become a multiview screen (null = it can). Slides always need another visible audience screen, and network / window-less outputs cannot be one. */
export function getMultiviewBlockReason(outputs: Outputs, id: string): "unsupported" | "last_audience" | null {
    const output = outputs?.[id]
    if (!output || !isAudienceOutput(output)) return "unsupported"
    if (output.invisible || NETWORK_KEYS.some((key) => !!output[key]) || output.rtmpData?.streaming || output.webrtcData?.streaming) return "unsupported"
    const another = Object.entries(outputs).some(([otherId, other]) => otherId !== id && isVisibleAudienceOutput(other))
    return another ? null : "last_audience"
}

/** The last enabled, visible audience output cannot be deleted (the fallback would have to invent one while a multiview screen is the only window left). */
export function canDeleteOutput(outputs: Outputs, id: string): boolean {
    const output = outputs?.[id]
    if (!output) return false
    if (!isVisibleAudienceOutput(output)) return true
    return Object.entries(outputs).some(([otherId, other]) => otherId !== id && isVisibleAudienceOutput(other))
}

/** Display order of the 출력 page cards: audience, stage, (multiview), the hidden live output last; by name inside a group. */
function displayRank(output: Output): number {
    if (output.invisible && output.rtmp) return 3
    if (output.multiview) return 2
    return output.stageOutput ? 1 : 0
}
export function compareOutputsForDisplay(a: Output, b: Output): number {
    const rank = displayRank(a) - displayRank(b)
    if (rank) return rank
    if (a.stageOutput !== b.stageOutput) return (a.stageOutput || "").localeCompare(b.stageOutput || "")
    return (a.name || "").localeCompare(b.name || "", undefined, { numeric: true, sensitivity: "base" })
}

/** Every output a multiview screen can show, in the order of the 출력 page cards: all other outputs that are not multiview themselves. */
export function getMultiviewEligibleIds(outputs: Outputs, selfId = ""): string[] {
    return Object.entries(outputs || {})
        .filter(([id, output]) => id !== selfId && !!output && !output.multiview)
        .sort((a, b) => compareOutputsForDisplay(a[1], b[1]))
        .map(([id]) => id)
}

/** The outputs a multiview screen currently shows. Without an explicit list ("all", the state until the user changes the selection) every eligible output is shown, new ones included. An explicit list keeps only outputs that still exist. */
export function getMultiviewSourceIds(outputs: Outputs, selfId: string): string[] {
    const eligible = getMultiviewEligibleIds(outputs, selfId)
    const chosen = outputs?.[selfId]?.multiview?.outputs
    if (!Array.isArray(chosen)) return eligible
    return eligible.filter((id) => chosen.includes(id))
}

export const MULTIVIEW_MAX = 9

/** Grid of a multiview screen: 1 -> 1x1, 2 -> 2x1, 3-4 -> 2x2, 5-6 -> 3x2, 7-9 -> 3x3. More than 9 outputs: only the first 9 are shown. */
export function getMultiviewGrid(count: number): { cols: number; rows: number; shown: number } {
    const shown = Math.max(0, Math.min(MULTIVIEW_MAX, Math.floor(count) || 0))
    if (shown <= 1) return { cols: 1, rows: 1, shown }
    if (shown === 2) return { cols: 2, rows: 1, shown }
    if (shown <= 4) return { cols: 2, rows: 2, shown }
    if (shown <= 6) return { cols: 3, rows: 2, shown }
    return { cols: 3, rows: 3, shown }
}
