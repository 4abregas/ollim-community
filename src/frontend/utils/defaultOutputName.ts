import { get } from "svelte/store"
import { dictionary, outputs } from "../stores"
import { translateText } from "./language"

// the electron defaults ship the Korean name (a fresh install is Korean), "Primary" is what older data folders have
const UNTOUCHED_DEFAULT_NAMES = ["Primary", "회중 화면"]

/** The first output of a fresh (or reset) install is called "회중 화면" in the electron defaults ("Primary" in older data folders): give it the translated name. Only touches that untouched default, never an existing user's output. */
export function translateDefaultOutputName() {
    // outputs not loaded yet
    if (!Object.keys(get(outputs)).length) return false
    if (!UNTOUCHED_DEFAULT_NAMES.includes(get(outputs).default?.name)) return true
    if (!Object.keys(get(dictionary) || {}).length) return false

    const name = translateText("controls.default_output_name")
    if (!name || name === "controls.default_output_name") return false

    outputs.update((a) => {
        if (UNTOUCHED_DEFAULT_NAMES.includes(a.default?.name)) a.default.name = name
        return a
    })
    return true
}

/** Only for data that was never set up (`initialized` false): waits until the dictionary and the outputs are loaded, renames once, then stops listening. */
export function translateDefaultOutputNameWhenReady() {
    let done = false
    const unsubscribers: (() => void)[] = []
    const check = () => {
        if (done) return
        if (translateDefaultOutputName()) {
            done = true
            setTimeout(() => unsubscribers.forEach((u) => u()))
        }
    }
    unsubscribers.push(dictionary.subscribe(check), outputs.subscribe(check))
}
