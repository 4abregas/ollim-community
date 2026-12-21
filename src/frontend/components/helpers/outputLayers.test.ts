import { describe, expect, it } from "vitest"
import { combineLayers, isLayerShown, matchPreset, showLayerPresets } from "./outputLayers"

describe("outputLayers", () => {
    it("shows everything but 공지 when nothing is stored", () => {
        expect(isLayerShown(undefined, "message")).toBe(true)
        expect(isLayerShown({}, "media")).toBe(true)
        expect(isLayerShown(undefined, "announcement")).toBe(false)
        expect(isLayerShown({}, "announcement")).toBe(false)
        expect(isLayerShown({ announcement: true }, "announcement")).toBe(true)
        // 영상 입력 is shown by default, off in the 가사만 / 공지만 presets
        expect(isLayerShown({}, "videoInput")).toBe(true)
        // a missing 영상 입력 key follows 미디어: outputs saved as 가사만 / 공지만 before the layer existed stay without camera and keep their preset
        expect(isLayerShown({ media: false }, "videoInput")).toBe(false)
        expect(isLayerShown({ media: false, videoInput: true }, "videoInput")).toBe(true)
        expect(matchPreset({ slide: true, media: false, props: false, message: false, announcement: false })).toBe("lyrics")
        expect(matchPreset({ slide: false, media: false, props: false, message: true, announcement: true })).toBe("announcement")
        expect(isLayerShown({ videoInput: false }, "videoInput")).toBe(false)
        expect(showLayerPresets.lyrics.videoInput).toBe(false)
        expect(showLayerPresets.announcement.videoInput).toBe(false)
        expect(matchPreset(undefined)).toBe("default")
        expect(matchPreset({})).toBe("default")
    })

    it("combines style layers with output switches", () => {
        const style = ["background", "slide", "overlays"]
        expect(combineLayers(style, undefined)).toEqual(style)
        expect(combineLayers(style, { media: false })).toEqual(["slide", "overlays"])
        expect(combineLayers(style, showLayerPresets.lyrics)).toEqual(["slide"])
        expect(combineLayers(style, showLayerPresets.announcement)).toEqual([])
        // a layer the style turned off stays off even when the output allows it
        expect(combineLayers(["slide"], showLayerPresets.default)).toEqual(["slide"])
    })

    it("matches presets", () => {
        expect(matchPreset(showLayerPresets.lyrics)).toBe("lyrics")
        expect(matchPreset(showLayerPresets.announcement)).toBe("announcement")
        expect(matchPreset({ message: false })).toBe("")
    })
})
