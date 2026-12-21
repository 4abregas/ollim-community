import type { ShowLayerKey, ShowLayers } from "../../../types/Output"

// per-output "표시 내용" (what an output shows). A missing key means shown, except 공지 (announcement), which is off until switched on.

export const showLayerKeys: ShowLayerKey[] = ["slide", "media", "props", "message", "announcement", "videoInput"]

export type ShowLayerPreset = "default" | "lyrics" | "announcement"

export const showLayerPresets: { [id in ShowLayerPreset]: { [key in ShowLayerKey]: boolean } } = {
    default: { slide: true, media: true, props: true, message: true, announcement: false, videoInput: true },
    lyrics: { slide: true, media: false, props: false, message: false, announcement: false, videoInput: false },
    announcement: { slide: false, media: false, props: false, message: true, announcement: true, videoInput: false }
}

export function isLayerShown(showLayers: ShowLayers | undefined | null, key: ShowLayerKey): boolean {
    const value = showLayers?.[key]
    if (key === "announcement") return value === true
    // 영상 입력 follows the 미디어 switch until it is set itself (outputs saved before it existed keep their preset)
    if (key === "videoInput" && value === undefined) return showLayers?.media !== false
    return value !== false
}

/** Style layer ids (Settings > Styles "active layers") that match the output content switches. */
const styleLayerKey: { [id: string]: ShowLayerKey } = { background: "media", slide: "slide", overlays: "props" }

/** A layer is shown only if both the style and the output allow it. */
export function combineLayers(styleLayers: string[], showLayers: ShowLayers | undefined | null): string[] {
    if (!showLayers) return styleLayers
    return styleLayers.filter((id) => !styleLayerKey[id] || isLayerShown(showLayers, styleLayerKey[id]))
}

/** Which preset the current switches equal, or "" (custom). */
export function matchPreset(showLayers: ShowLayers | undefined | null): ShowLayerPreset | "" {
    const ids = Object.keys(showLayerPresets) as ShowLayerPreset[]
    return ids.find((id) => showLayerKeys.every((key) => isLayerShown(showLayers, key) === showLayerPresets[id][key])) || ""
}
