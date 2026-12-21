import { get } from "svelte/store"
import { shows, showsCache } from "../../stores"

/** A presentation whose "보낼 곳" is 공지. It is never put on the slide layer (see setOutput and the entry points that route it). */
export function isAnnouncementShow(showId: string): boolean {
    if (!showId) return false
    return get(shows)[showId]?.announcement === true || get(showsCache)[showId]?.announcement === true
}
