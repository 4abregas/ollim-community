import { get } from "svelte/store"
import type { ProjectShowRef } from "../../../types/Projects"
import { categories, dictionary, effects, overlays, playerVideos, shows, showsCache } from "../../stores"
import { translateText } from "../../utils/language"
import { getFileName, removeExtension } from "../helpers/media"

// labels of playlist items in the easy screen

export function getItemName(item: ProjectShowRef | undefined, _updater: any = null): string {
    if (!item) return ""
    const type = item.type || "show"
    let name = ""

    if (type === "show") name = get(shows)[item.id]?.name || item.name || ""
    else if (type === "overlay") name = get(overlays)[item.id]?.name || ""
    else if (type === "effect") name = get(effects)[item.id]?.name || ""
    else if (type === "player") name = get(playerVideos)[item.id]?.name || item.data?.name || item.data?.id || ""
    else if (type === "section" || type === "show_placeholder") name = item.name || ""
    else name = item.name || removeExtension(getFileName(item.id))

    return name || item.id
}

const TYPE_CHIPS: { [type: string]: string } = {
    pdf: "easy.chip_pdf",
    ppt: "easy.chip_ppt",
    image: "easy.chip_image",
    video: "easy.chip_video",
    player: "easy.chip_youtube",
    audio: "easy.chip_audio",
    camera: "easy.chip_camera",
    screen: "easy.chip_screen",
    ndi: "easy.chip_ndi",
    overlay: "easy.chip_prop",
    effect: "easy.chip_effect",
    folder: "easy.chip_folder",
    section: "easy.chip_section",
    show_placeholder: "easy.chip_placeholder"
}

/** The type chip: scripture = 성경, otherwise the category of a presentation (or 슬라이드), the media type for everything else. */
export function getItemChip(item: ProjectShowRef | undefined, _updater: any = null): string {
    if (!item) return ""
    const type = item.type || "show"
    if (type !== "show") return translateText(TYPE_CHIPS[type] || "easy.chip_slide", get(dictionary))

    if (get(showsCache)[item.id]?.reference?.type === "scripture") return translateText("easy.chip_scripture", get(dictionary))

    const categoryId = get(shows)[item.id]?.category
    const category = categoryId ? get(categories)[categoryId] : null
    if (category?.name) return translateText(category.name, get(dictionary))

    return translateText("easy.chip_slide", get(dictionary))
}
