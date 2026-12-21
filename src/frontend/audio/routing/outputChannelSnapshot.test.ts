import { describe, expect, it } from "vitest"
import { restoreOutputChannel, snapshotOutputChannel } from "./outputChannelSnapshot"

const routing: any = {
    channels: [
        { id: "channel_a", name: "A", outputLink: "a" },
        { id: "channel_b", name: "B", outputLink: "b" }
    ],
    connections: [
        { from: "drawer_audio", to: "channel_a" },
        { from: "channel_a", to: "network_sub_a" },
        { from: "drawer_audio", to: "channel_b" }
    ]
}

describe("output audio channel snapshot", () => {
    it("snapshots only the channel of that output", () => {
        const s = snapshotOutputChannel(routing, "a")!
        expect(s.channel.id).toBe("channel_a")
        expect(s.connections).toHaveLength(2)
        expect(snapshotOutputChannel(routing, "zzz")).toBeNull()
    })

    it("restores after removal and never duplicates", () => {
        const s = snapshotOutputChannel(routing, "a")!
        const removed = { channels: routing.channels.filter((c) => c.id !== "channel_a"), connections: routing.connections.filter((c) => c.to !== "channel_a" && c.from !== "channel_a") }
        const back = restoreOutputChannel(removed as any, s)!
        expect(back.channels.map((c) => c.id).sort()).toEqual(["channel_a", "channel_b"])
        expect(back.connections).toHaveLength(3)
        const again = restoreOutputChannel(back, s)!
        expect(again.connections).toHaveLength(3)
        expect(again.channels).toHaveLength(2)
    })

    it("keeps connections that differ only by channel index or type", () => {
        const multi: any = {
            channels: [{ id: "channel_a", name: "A", outputLink: "a" }],
            connections: [
                { from: "channel_a", to: "speaker_sub_x", toChannelIndex: 0 },
                { from: "channel_a", to: "speaker_sub_x", toChannelIndex: 1 },
                { from: "channel_a", to: "speaker_sub_x", toChannelIndex: 1, type: "sidechain" }
            ]
        }
        const s = snapshotOutputChannel(multi, "a")!
        const back = restoreOutputChannel({ channels: [], connections: [] } as any, s)!
        expect(back.connections).toHaveLength(3)
        expect(restoreOutputChannel(back, s)!.connections).toHaveLength(3)
    })
})
