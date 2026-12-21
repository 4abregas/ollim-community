// "이전에 표시한 화면으로": a bounded stack of what was on air before each change.
// Going back pops one entry and restores it; that restore is not recorded as a new change, so pressing the button twice goes two steps back (it never toggles).

export type AirSnapshot = {
    slide: { id: string; layout?: string; index?: number; line?: number; revealCount?: number; itemClickReveal?: boolean; type?: string; page?: number; [key: string]: any } | null
    background: { type?: string; path?: string; id?: string; [key: string]: any } | null
}

export const AIR_HISTORY_LIMIT = 30

/** Identity of a snapshot: the fields that decide what the audience sees. */
export function airKey(snapshot: AirSnapshot): string {
    const s = snapshot.slide
    const b = snapshot.background
    return JSON.stringify([s ? [s.id, s.layout || "", s.index ?? null, s.line || 0, s.revealCount || 0, !!s.itemClickReveal, s.type || "", s.page ?? null] : null, b ? [b.type || "", b.path || b.id || ""] : null])
}

export function createAirHistory(limit = AIR_HISTORY_LIMIT) {
    let current: AirSnapshot | null = null
    let currentKey = ""
    let stack: AirSnapshot[] = []
    // the key a restore is expected to produce: the next observed change with this key is not a new change
    let restoring: string | null = null

    return {
        /** Called with the real on-air state every time it may have changed. */
        observe(snapshot: AirSnapshot) {
            const key = airKey(snapshot)
            if (current && key === currentKey) return

            const wasRestore = restoring !== null && key === restoring
            restoring = null
            if (current && !wasRestore) {
                stack.push(current)
                if (stack.length > limit) stack = stack.slice(stack.length - limit)
            }
            current = snapshot
            currentKey = key
        },
        /** The state to restore (one step back), or null when there is nothing to go back to. */
        back(): AirSnapshot | null {
            // entries equal to what is on air now would not change anything
            while (stack.length && airKey(stack[stack.length - 1]) === currentKey) stack.pop()
            const previous = stack.pop() || null
            if (!previous) return null
            restoring = airKey(previous)
            return previous
        },
        /** true when `back()` would restore something different from what is on air */
        canBack(): boolean {
            return stack.some((a) => airKey(a) !== currentKey)
        },
        get size() {
            return stack.length
        },
        reset() {
            current = null
            currentKey = ""
            stack = []
            restoring = null
        }
    }
}
