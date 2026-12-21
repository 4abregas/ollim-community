import { derived, get } from "svelte/store"
import { activePage, activeProject, editingProjectTemplate, focusMode, projects, projectView, selected, special } from "../../stores"
import { openProject } from "../show/project"

export type ScreenMode = "easy" | "expert"

/** 쉬운 화면 is only used when it was chosen (fresh installs choose it on first start); a missing key keeps the existing 전문가 화면. */
export const isEasyMode = derived(special, ($special) => $special?.screenMode === "easy")

export function setScreenMode(mode: ScreenMode) {
    if (get(special).screenMode === mode) return

    special.update((a) => {
        a.screenMode = mode
        return a
    })

    if (mode === "easy") {
        // the easy screen only has the presentation and settings pages and works on the open playlist
        focusMode.set(false)
        editingProjectTemplate.set("")
        projectView.set(false)
        // a leftover selection of the expert screen (slides, playlist items) must not be removable with the keyboard
        selected.set({ id: null, data: [] })
        if (get(activePage) !== "settings") activePage.set("show")
        if (!get(activeProject)) {
            const first = Object.entries(get(projects))
                .filter(([_id, project]) => project && !project.archived && !project.deleted)
                .sort((a, b) => (b[1].used || b[1].created || 0) - (a[1].used || a[1].created || 0))[0]
            if (first) openProject(first[0])
        }
    }
}
