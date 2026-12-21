import type { AudioRoutingConfig as AudioRouting, AudioRoutingChannel, AudioRoutingConnection } from "../../../types/AudioRouting"

/** What `removeOutputAudioChannel` takes away for one output: its channel and every connection touching it. Kept in the history entry so undo can bring it back. */
export interface OutputChannelSnapshot {
    channel: AudioRoutingChannel
    connections: AudioRoutingConnection[]
}

export function snapshotOutputChannel(routing: AudioRouting | null | undefined, outputId: string): OutputChannelSnapshot | null {
    const channelId = `channel_${outputId}`
    const channel = routing?.channels?.find((c) => c.id === channelId)
    if (!routing || !channel) return null
    const connections = routing.connections.filter((c) => c.from === channelId || c.to === channelId)
    return JSON.parse(JSON.stringify({ channel, connections }))
}

/** Put a snapshot back (no duplicates, so calling it twice is harmless). */
export function restoreOutputChannel(routing: AudioRouting | null | undefined, snapshot: OutputChannelSnapshot): AudioRouting | null | undefined {
    if (!routing) return routing
    const channels = routing.channels.some((c) => c.id === snapshot.channel.id) ? routing.channels : [...routing.channels, JSON.parse(JSON.stringify(snapshot.channel))]
    const connections = [...routing.connections]
    const seen = new Set(connections.map(connectionKey))
    snapshot.connections.forEach((c) => {
        const key = connectionKey(c)
        if (seen.has(key)) return
        seen.add(key)
        connections.push({ ...c })
    })
    return { ...routing, channels, connections }
}

// same identity as `deduplicateConnections` in audioRoutingInit.ts: two connections between the same endpoints differ by channel index or type
function connectionKey(c: AudioRoutingConnection) {
    const fromCh = c.fromChannelIndex ?? (c.from.startsWith("mic_sub_") ? (c.channelIndex ?? -1) : -1)
    const toCh = c.toChannelIndex ?? (c.to.startsWith("speaker_sub_") ? (c.channelIndex ?? 0) : 0)
    return `${c.from}:${fromCh}->${c.to}:${toCh}:${c.type || "audio"}`
}
