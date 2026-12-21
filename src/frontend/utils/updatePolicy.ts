// Pure rules for when the update popup / actions are allowed (unit tested).

export interface OnAirState {
    /** an RTMP / web stream is running */
    streaming: boolean
    /** at least one output window is visible */
    outputDisplay: boolean
    /** something is shown on an output (slide, media, overlay...) */
    outputHasContent: boolean
}

/** A service is running: never update, never interrupt. */
export function isOnAir(state: OnAirState): boolean {
    return state.streaming || state.outputDisplay || state.outputHasContent
}

/**
 * The popup that appears by itself after startup:
 * not while on air, not on top of any other popup (this includes the first-run setup), and only if the user has not turned the alert off.
 */
export function canShowStartupUpdatePopup(input: { onAir: boolean; activePopup: string | null; alertEnabled: boolean }): boolean {
    return input.alertEnabled && !input.onAir && input.activePopup === null
}

/** Display text of release notes: plain text only, "- " list marks shown as bullets. */
export function formatReleaseNotes(notes: string): string {
    return (notes || "")
        .replace(/\r\n/g, "\n")
        .split("\n")
        .map((line) => line.replace(/^(\s*)[-*]\s+/, "$1• "))
        .join("\n")
        .trim()
}

// ---- install intent: "the next close should install the update" ----
// Armed by the restart button, consumed by the close that follows the save. It expires, so a close that never happens
// (save already running, user picks something else) cannot make a later normal quit install an update.
export const INSTALL_INTENT_MS = 60000
let installIntentAt = 0

export function armInstallIntent(now = Date.now()) {
    installIntentAt = now
}
export function disarmInstallIntent() {
    installIntentAt = 0
}
/** True once for a fresh intent; clears it. */
export function consumeInstallIntent(now = Date.now()): boolean {
    const fresh = installIntentAt > 0 && now - installIntentAt <= INSTALL_INTENT_MS
    installIntentAt = 0
    return fresh
}
