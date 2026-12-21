import type { Display } from "electron"
import { Main } from "../../../types/IPC/Main"
import type { Output } from "../../../types/Output"
import { requestMain } from "../../IPC/main"

// the real displays of this computer, numbered like the "identify screens" overlay (screen position, built-in display first)

export interface Monitor {
    id: string
    number: number
    bounds: { x: number; y: number; width: number; height: number }
}

export async function loadMonitors(): Promise<Monitor[]> {
    const displays: Display[] = (await requestMain(Main.GET_DISPLAYS)) || []
    // same order as the identify function in Settings > Output
    const sorted = [...displays].sort((a, b) => a.bounds.x - b.bounds.x).sort((a, b) => Number(b.internal) - Number(a.internal))
    return sorted.map((a, i) => ({ id: String(a.id), number: i + 1, bounds: a.bounds }))
}

/** The monitor an output window is on: the display holding the centre of its bounds (like the main process), else the saved screen id. */
export function findOutputMonitor(output: Output, monitors: Monitor[]): Monitor | null {
    if (output.invisible) return null

    const b = output.bounds
    if (b?.width && b?.height) {
        const cx = b.x + b.width / 2
        const cy = b.y + b.height / 2
        const tolerance = 1 // rounding of window positions
        const byCenter = monitors.find((a) => cx >= a.bounds.x - tolerance && cx < a.bounds.x + a.bounds.width + tolerance && cy >= a.bounds.y - tolerance && cy < a.bounds.y + a.bounds.height + tolerance)
        if (byCenter) return byCenter
    }

    if (output.screen) return monitors.find((a) => a.id === String(output.screen)) || null
    return null
}

/** The monitor this (operator) window is on. */
export function findMainWindowMonitor(monitors: Monitor[]): Monitor | null {
    const x = window.screenX + window.outerWidth / 2
    const y = window.screenY + window.outerHeight / 2
    return monitors.find((a) => x >= a.bounds.x && x < a.bounds.x + a.bounds.width && y >= a.bounds.y && y < a.bounds.y + a.bounds.height) || null
}
