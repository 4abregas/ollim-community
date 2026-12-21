import type { Outputs } from "../../../types/Output"
import { isAudienceOutput } from "./outputKinds"
import { isLayerShown } from "./outputLayers"

/** Outputs that really show 공지: enabled, not a stage screen, and with the 공지 switch on. The preview picker's "active" flag does not matter. */
export function getAnnouncementTargetIds(outputs: Outputs): string[] {
    return Object.entries(outputs || {})
        .filter(([_id, output]) => output && output.enabled === true && isAudienceOutput(output) && isLayerShown(output.showLayers, "announcement"))
        .map(([id]) => id)
}

/** Outputs that currently hold an announcement (also when 공지 was switched off there afterwards, so it can still be cleared). */
export function getAnnouncementHolderIds(outputs: Outputs): string[] {
    return Object.entries(outputs || {})
        .filter(([_id, output]) => !!output?.out?.announcement)
        .map(([id]) => id)
}
