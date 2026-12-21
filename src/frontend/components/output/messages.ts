import { uid } from "uid"
import { get } from "svelte/store"
import { audienceMessage, special, stageMessage } from "../../stores"

// 메시지 (audience banner) and 스테이지 메시지. The main window owns the auto-hide timer so every output clears together.
// Saved messages and the last chosen duration live in the saved `special` store; the shown message itself is not saved.

export const MESSAGE_MAX_LENGTH = 120

export type SavedMessage = { id: string; text: string }

export const messageDurations = [
    { seconds: 0, label: "controls.message_forever" },
    { seconds: 30, label: "controls.message_30s" },
    { seconds: 60, label: "controls.message_1m" },
    { seconds: 300, label: "controls.message_5m" }
]

let hideTimer: NodeJS.Timeout | null = null

export function getSavedMessages(): SavedMessage[] {
    const list = get(special).messages
    return Array.isArray(list) ? list : []
}

export function getMessageDuration(): number {
    const seconds = Number(get(special).messageDuration)
    return messageDurations.some((a) => a.seconds === seconds) ? seconds : 0
}

export function setMessageDuration(seconds: number) {
    special.update((a) => ({ ...a, messageDuration: seconds }))
}

export function showMessage(text: string, seconds = getMessageDuration()) {
    text = (text || "").trim().slice(0, MESSAGE_MAX_LENGTH)
    if (!text) return

    if (hideTimer) clearTimeout(hideTimer)
    hideTimer = null

    audienceMessage.set({ key: uid(5), text, endsAt: seconds ? Date.now() + seconds * 1000 : 0 })
    if (seconds) hideTimer = setTimeout(hideMessage, seconds * 1000)
}

export function hideMessage() {
    if (hideTimer) clearTimeout(hideTimer)
    hideTimer = null
    if (get(audienceMessage)) audienceMessage.set(null)
}

export function saveMessage(text: string) {
    text = (text || "").trim().slice(0, MESSAGE_MAX_LENGTH)
    if (!text || getSavedMessages().some((a) => a.text === text)) return
    special.update((a) => ({ ...a, messages: [...getSavedMessages(), { id: uid(5), text }] }))
}

export function deleteSavedMessage(id: string) {
    special.update((a) => ({ ...a, messages: getSavedMessages().filter((m) => m.id !== id) }))
}

export function sendStageMessage(text: string) {
    stageMessage.set((text || "").trim().slice(0, MESSAGE_MAX_LENGTH))
}

export function clearStageMessage() {
    stageMessage.set("")
}
