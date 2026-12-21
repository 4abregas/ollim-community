import { describe, expect, it } from "vitest"
import { getAnnouncementHolderIds, getAnnouncementTargetIds } from "./announcementTargets"

const out = (extra: any) => ({ enabled: true, active: true, ...extra }) as any

describe("announcement targets", () => {
    it("targets enabled audience outputs with 공지 on, ignoring the picker's active flag", () => {
        const outputs = {
            sanctuary: out({ showLayers: undefined }),
            lobby: out({ active: false, showLayers: { announcement: true } }),
            hidden: out({ invisible: true, rtmp: true, showLayers: { announcement: true } }),
            hiddenOff: out({ invisible: true, rtmp: true }),
            stage: out({ stageOutput: "s", showLayers: { announcement: true } }),
            multiview: out({ multiview: { outputs: ["sanctuary"] }, showLayers: { announcement: true } }),
            disabled: out({ enabled: false, showLayers: { announcement: true } })
        }
        expect(getAnnouncementTargetIds(outputs)).toEqual(["lobby", "hidden"])
    })

    it("finds outputs holding an announcement even when 공지 was switched off", () => {
        const outputs = { a: out({ out: { announcement: { id: "x" } } }), b: out({ out: { announcement: null } }), c: out({}) }
        expect(getAnnouncementHolderIds(outputs)).toEqual(["a"])
    })
})
