import type { OutSlide } from "../../../types/Show"

// Pure helpers for the 전체 지우기 / 복원 cache (`outputCache`): per output id the whole `out` (only outputs selected in the preview picker),
// `playing*` keys for audio, and `announcements` = the announcement of every output that held one (clearAnnouncement clears them all).

export type OutputCacheData = { [key: string]: any }
export const ANNOUNCEMENTS_KEY = "announcements"

export function isOutputCacheKey(key: string) {
    return !key.includes("playing") && key !== ANNOUNCEMENTS_KEY
}

/**
 * Content was already cleared, only an announcement is live: update just the announcement part. The existing per-output and audio entries are kept
 * (the restore cache is never wiped by non-content state).
 */
export function updateAnnouncementCache(cache: OutputCacheData | null, announcements: { [outputId: string]: OutSlide }): OutputCacheData {
    const next: OutputCacheData = { ...(cache || {}) }
    Object.keys(next).forEach((key) => {
        if (!isOutputCacheKey(key) || !next[key]) return
        // a whole-output snapshot must agree with the announcement that was just cleared
        const snapshot = { ...next[key] }
        if (announcements[key]) snapshot.announcement = announcements[key]
        else delete snapshot.announcement
        next[key] = snapshot
    })
    next[ANNOUNCEMENTS_KEY] = announcements
    return next
}

/**
 * Which outputs get their whole `out` back and which only their announcement. Decided by whether a whole snapshot is actually restored
 * (it exists, the output is selected now and still exists), not by the current selection alone.
 */
export function planRestore(cache: OutputCacheData, selectedIds: string[], existingIds: string[]) {
    const full = Object.keys(cache).filter((id) => isOutputCacheKey(id) && cache[id] && selectedIds.includes(id) && existingIds.includes(id))
    const announcementOnly: { [outputId: string]: OutSlide } = {}
    Object.entries((cache[ANNOUNCEMENTS_KEY] || {}) as { [outputId: string]: OutSlide }).forEach(([id, announcement]) => {
        if (!full.includes(id) && existingIds.includes(id)) announcementOnly[id] = announcement
    })
    return { full, announcementOnly }
}
