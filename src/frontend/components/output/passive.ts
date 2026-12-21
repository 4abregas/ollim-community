import { getContext, setContext } from "svelte"

// A "passive" subtree is a read-only picture of another output (multiview tiles): it must not play sound, open cameras or screen captures,
// load web pages or send anything to the main window. The tile grid sets the flag, the components that would do those things read it.
const PASSIVE_KEY = "passiveTile"

export function setPassive() {
    setContext(PASSIVE_KEY, true)
}

export function isPassive(): boolean {
    return !!getContext(PASSIVE_KEY)
}
