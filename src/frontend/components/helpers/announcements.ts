import { get } from "svelte/store"
import type { OutSlide } from "../../../types/Show"
import { newToast } from "../../utils/common"
import { activeEdit, activePage, outLocked, outputs, shows, showsCache } from "../../stores"
import { isAnnouncementShow } from "./announcementShow"
import { nextAnnouncementIndex } from "./announcementOrder"
import { getAnnouncementHolderIds, getAnnouncementTargetIds } from "./announcementTargets"
import { clone } from "./array"
import { setOutput } from "./output"
import { _show } from "./shows"

// 공지 (announcement) layer: a presentation whose "보낼 곳" is 공지 plays here, separate from the slide layer (`out.slide`).
// It is only a different slot in each output's `out` object, so slide, background, audio, stage display and the slide counter are never touched.

export { isAnnouncementShow }

/** Set "보낼 곳" of a presentation: true = 공지, false = 슬라이드. Saved with the show (and its list entry, like `locked`). */
export function setShowSendTo(showId: string, announcement: boolean) {
    showsCache.update((a) => {
        if (!a[showId]) return a
        if (announcement) a[showId].announcement = true
        else delete a[showId].announcement
        return a
    })
    shows.update((a) => {
        if (!a[showId]) return a
        if (announcement) a[showId].announcement = true
        else delete a[showId].announcement
        return a
    })
}

/**
 * Play one slide of a presentation on the announcement layer of every output that shows 공지.
 * Returns false (and tells the operator) when no output shows 공지.
 */
export function playAnnouncement(showId: string, layout: string, index: number): boolean {
    const targets = getAnnouncementTargetIds(get(outputs))
    if (!targets.length) {
        newToast("toast.no_announcement_output")
        return false
    }

    // keep the editor on the clicked slide, like a normal slide click
    if (get(activePage) !== "edit") activeEdit.set({ slide: index, items: [] })

    // clicking the slide again restarts its timer (only on the outputs it is sent to)
    targets.forEach(clearTimer)

    const data: OutSlide = { id: showId, layout, index }
    targets.forEach((outputId) => setOutput("announcement", clone(data), false, outputId))
    return true
}

/** Entry points that "play this slide" call this first: a 공지 presentation goes to the announcement layer instead of the slide layer. Returns true when handled. */
export function routeAnnouncement(showId: string, layout: string, index: number): boolean {
    if (!isAnnouncementShow(showId)) return false
    playAnnouncement(showId, layout, index)
    return true
}

export function clearAnnouncement(specificOutputId = "") {
    const ids = specificOutputId ? [specificOutputId] : getAnnouncementHolderIds(get(outputs))
    ids.forEach((outputId) => setOutput("announcement", null, false, outputId))
}

// NEXT TIMERS (per slide "nextTimer" seconds)
// The announcement layer has its own timers: they never use the slide layer's timer (`out.transition` / `slideTimers`), so the two layers cannot disturb each other.

const timers: { [outputId: string]: { key: string; timeout: ReturnType<typeof setTimeout> } } = {}

function announcementKey(out: OutSlide | null | undefined) {
    return out ? `${out.id}|${out.layout}|${out.index}` : ""
}

function clearTimer(outputId: string) {
    if (!timers[outputId]) return
    clearTimeout(timers[outputId].timeout)
    delete timers[outputId]
}

function arm(outputId: string, key: string, seconds: number) {
    timers[outputId] = { key, timeout: setTimeout(() => fire(outputId, key, seconds), seconds * 1000) }
}

function fire(outputId: string, key: string, seconds: number) {
    delete timers[outputId]

    // like the slide timers, the loop waits while the output is locked
    if (get(outLocked)) return arm(outputId, key, seconds)

    const current = get(outputs)[outputId]?.out?.announcement
    if (!current) return

    const refs = _show(current.id).layouts([current.layout]).ref()[0] || []
    const next = nextAnnouncementIndex(refs, current.index ?? -1)
    if (next === null) return

    // set directly on this output (a different output may show another slide)
    setOutput("announcement", { ...clone(current), index: next }, false, outputId, false, true)
}

/** Start / restart / stop the timers to match what each output shows now. Called whenever the outputs change. */
export function syncAnnouncementTimers(updater = get(outputs)) {
    Object.keys(timers).forEach((id) => {
        if (!updater[id]?.out?.announcement) clearTimer(id)
    })

    const stale: string[] = []
    Object.entries(updater).forEach(([outputId, output]) => {
        const announcement = output?.out?.announcement
        if (!announcement) return

        // the presentation was deleted or switched back to 슬라이드: take it off the layer
        if (!isAnnouncementShow(announcement.id)) {
            stale.push(outputId)
            return
        }

        const key = announcementKey(announcement)
        if (timers[outputId]?.key === key) return
        clearTimer(outputId)

        const refs = _show(announcement.id).layouts([announcement.layout]).ref()[0] || []
        const duration = Number(refs[announcement.index ?? -1]?.data?.nextTimer || 0)
        if (duration > 0) arm(outputId, key, duration)
    })

    if (stale.length) setTimeout(() => stale.forEach((id) => clearAnnouncementOf(id)))
}
function clearAnnouncementOf(outputId: string) {
    clearTimer(outputId)
    setOutput("announcement", null, false, outputId)
}

let started = false
/** Main window only. */
export function startAnnouncementTimers() {
    if (started) return
    started = true
    outputs.subscribe((data) => syncAnnouncementTimers(data))
    // a show deleted, or switched back to 슬라이드, leaves the layer
    shows.subscribe(() => syncAnnouncementTimers())
}
