import { get } from "svelte/store"
import { outLocked, outputs } from "../../../stores"
import { getFirstActiveOutput, setOutput } from "../../helpers/output"
import { clearBackground, clearVideoInput } from "../../output/clear"

// shared by the media drawer (미디어 > 입력) and the 영상 입력 tab in the right panel
export function clickInput(e: any, item: any, type: string) {
    if (get(outLocked) || e?.ctrlKey || e?.metaKey) return

    const currentOutput = getFirstActiveOutput(get(outputs))

    // cameras and screen / window captures go to the 영상 입력 layer (below the media layer); NDI / OMT / Blackmagic stay backgrounds
    if (type === "camera" || type === "screen") {
        if (currentOutput?.out?.videoInput?.id === item.id) clearVideoInput()
        else setOutput("videoInput", { name: item.name, id: item.id, cameraGroup: item.group || item.cameraGroup, type })
        return
    }

    if (currentOutput?.out?.background?.id === item.id) clearBackground()
    else setOutput("background", { name: item.name, id: item.id, cameraGroup: item.group || item.cameraGroup, type })
}
