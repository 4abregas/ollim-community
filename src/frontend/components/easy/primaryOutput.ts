import type { Outputs } from "../../../types/Output"
import { compareOutputsForDisplay, isAudienceOutput, isVisibleAudienceOutput } from "../helpers/outputKinds"

/** The output the easy screen mirrors and follows: the first ACTIVE visible audience output (the one slides are sent to), else the first visible audience output (never stage, multiview or the hidden live output). */
export function pickPrimaryOutputId(all: Outputs): string {
    const visible = Object.entries(all || {})
        .filter(([_id, output]) => isVisibleAudienceOutput(output))
        .sort((a, b) => compareOutputsForDisplay(a[1], b[1]))
    const active = visible.find(([_id, output]) => output.active === true)
    if (active) return active[0]
    if (visible.length) return visible[0][0]
    return Object.entries(all || {}).find(([_id, output]) => isAudienceOutput(output) && output.enabled)?.[0] || ""
}
