import type { Themes } from "../../types/Settings"
import { defaultThemes } from "../components/settings/tabs/defaultThemes"

const norm = (value: unknown) => String(value ?? "").toLowerCase().replace(/\s+/g, "")

// colours of the built-in themes before the matte grey look (each value: all earlier defaults of that key)
const oldColors: { [theme: string]: { requires: [string, string[]]; keys: { [key: string]: string[] } } } = {
    default: {
        requires: ["secondary", ["#f0008c", "#e6349c"]],
        keys: {
            primary: ["#242832", "#292c36"],
            "primary-lighter": ["#2f3542"],
            "primary-darker": ["#191923"],
            "primary-darkest": ["#12121c"],
            text: ["#f0f0ff"],
            textInvert: ["#131313"],
            "secondary-text": ["#f0f0ff"],
            secondary: ["#f0008c", "#e6349c"],
            "secondary-opacity": ["rgba(240, 0, 140, 0.5)", "rgb(230 52 156 / 0.5)", "rgba(230, 52, 156, 0.5)"],
            hover: ["rgb(255 255 255 / 0.05)"],
            focus: ["rgb(255 255 255 / 0.1)"]
        }
    },
    light: {
        requires: ["primary", ["#dadde2"]],
        keys: {
            secondary: ["#f0008c"],
            "secondary-opacity": ["rgb(230 52 156 / 0.5)"]
        }
    }
}
// values are compared without whitespace and case
const clean = (list: string[]) => list.map(norm)

/** Gives the built-in "default" and "light" themes of an existing install the current colours. Only keys that still have the old built-in value are replaced (user changes and fonts stay). Returns true when something changed. */
export function upgradeDefaultTheme(allThemes: { [key: string]: Themes }): boolean {
    let changed = false

    Object.entries(oldColors).forEach(([id, old]) => {
        const current = allThemes?.[id]
        if (!current?.colors) return

        const [requiredKey, requiredValues] = old.requires
        if (!clean(requiredValues).includes(norm(current.colors[requiredKey]))) return

        Object.entries(old.keys).forEach(([key, oldValues]) => {
            const newValue = defaultThemes[id]?.colors?.[key]
            if (newValue === undefined || !clean(oldValues).includes(norm(current.colors[key]))) return
            current.colors[key] = newValue
            changed = true
        })
    })

    return changed
}

const OLD_OUTPUT_COLOR = "#f0008c"
const NEW_OUTPUT_COLOR = "#e0892b"

/** Outputs that still have the old pink default colour get the new default colour. Returns true when something changed. */
export function upgradeOutputColors(allOutputs: { [id: string]: { color?: string } }): boolean {
    let changed = false
    Object.values(allOutputs || {}).forEach((output) => {
        if (typeof output?.color !== "string" || output.color.toLowerCase() !== OLD_OUTPUT_COLOR) return
        output.color = NEW_OUTPUT_COLOR
        changed = true
    })
    return changed
}
