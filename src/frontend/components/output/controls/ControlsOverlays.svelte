<script lang="ts">
    import { get } from "svelte/store"
    import { activePopup, activeRename, drawerTabsData, effects, overlayCategories, overlays, selected } from "../../../stores"
    import { translateText } from "../../../utils/language"
    import { getAccess } from "../../../utils/profile"
    import { keysToID, sortObject } from "../../helpers/array"
    import { deleteAction } from "../../helpers/clipboard"
    import { history } from "../../helpers/history"
    import Overlays from "../../drawer/pages/Overlays.svelte"
    import SubTabMenu from "./SubTabMenu.svelte"
    import SubTabPicker from "./SubTabPicker.svelte"
    import type { SubTabMenuItem } from "./subTabMenu"

    // the drawer's overlay (프롭) page (same content and shared selected category), without the category list
    const profile = getAccess("overlays")

    $: active = $drawerTabsData.overlays?.activeSubTab || "all"

    $: categories = sortObject(
        keysToID($overlayCategories).filter((a) => profile[a.id] !== "none"),
        "name"
    )
    $: uncategorized = Object.values($overlays).filter((a) => a && (a.category === null || !$overlayCategories[a.category || ""])).length
    // categories put on hold stay reachable (at the end) so they can be taken back
    $: options = [
        { id: "all", name: "category.all" },
        ...(uncategorized || active === "unlabeled" ? [{ id: "unlabeled", name: "category.unlabeled" }] : []),
        ...(Object.keys($effects).length || active === "effects" ? [{ id: "effects", name: "tabs.effects" }] : []),
        ...categories.filter((a: any) => !a.isArchive).map((a: any) => ({ id: a.id, name: a.name || "—" })),
        ...categories.filter((a: any) => a.isArchive).map((a: any) => ({ id: a.id, name: `${a.name || "—"} (${translateText("actions.archive_title")})` }))
    ]

    function change(e: CustomEvent<string>) {
        setActive(e.detail)
    }
    function setActive(id: string) {
        drawerTabsData.update((a) => {
            if (!a.overlays) a.overlays = { enabled: true, activeSubTab: id }
            else a.overlays.activeSubTab = id
            return a
        })
    }

    // ⋮ menu (the same actions as the drawer's category list and its right-click menu)
    $: category = $overlayCategories[active]
    $: readOnly = profile.global === "read"
    $: categoryReadOnly = readOnly || profile[active] === "read"

    function newCategory() {
        history({ id: "UPDATE", location: { page: "drawer", id: "category_overlays" } })
        // the new category is selected: rename it here (the drawer's own rename box is not on screen)
        activeRename.set(null)
        startRename(get(drawerTabsData).overlays?.activeSubTab || "")
    }

    let renaming = false
    let renameValue = ""
    let renameId = ""
    // the id is passed explicitly: a just created category is not the reactive "active" yet
    function startRename(id: string = active) {
        renameId = id
        renameValue = translateText(get(overlayCategories)[id]?.name || "")
        renaming = true
    }
    function rename(e: CustomEvent<string>) {
        renaming = false
        const id = renameId
        const value = e.detail
        // nothing is written if the name was not changed (a default category keeps its default name)
        if (value === renameValue) return
        overlayCategories.update((a) => {
            if (!a[id]) return a
            if (a[id].default) delete a[id].default
            a[id].name = value
            return a
        })
    }

    function changeIcon() {
        selected.set({ id: "category_overlays", data: [active] })
        activePopup.set("icon")
        // the selection is only for the icon popup: a later Delete / Backspace must not act on the category
        let first = true
        const unsubscribe = activePopup.subscribe((popup) => {
            if (first) {
                first = false
                return
            }
            if (popup === "icon") return
            setTimeout(() => unsubscribe())
            if (get(selected).id === "category_overlays") selected.set({ id: null, data: [] })
        })
    }
    function toggleArchive() {
        const id = active
        overlayCategories.update((a) => {
            if (a[id]) a[id].isArchive = !a[id].isArchive
            return a
        })
    }
    function remove() {
        deleteAction({ id: "category_overlays", data: [active] } as any)
    }

    $: menuItems = [
        { type: "item", label: "new.category", disabled: readOnly, action: newCategory },
        ...(category
            ? [
                  { type: "title", label: "controls.menu_selected_category" },
                  { type: "item", label: "actions.rename", disabled: categoryReadOnly, action: () => startRename() },
                  { type: "item", label: "context.changeIcon", disabled: categoryReadOnly, action: changeIcon },
                  { type: "item", label: category.isArchive ? "controls.menu_unarchive" : "context.use_as_archive", disabled: categoryReadOnly, action: toggleArchive },
                  { type: "item", label: "controls.menu_delete_category", desc: "controls.menu_delete_category_desc", danger: true, disabled: categoryReadOnly, action: remove }
              ]
            : [])
    ] as SubTabMenuItem[]
</script>

<SubTabPicker {options} {active} {renaming} {renameValue} on:change={change} on:rename={rename} on:renameCancel={() => (renaming = false)}>
    <SubTabMenu items={menuItems} />
</SubTabPicker>
<div class="overlays">
    <Overlays {active} searchValue="" compact />
</div>

<style>
    .overlays {
        position: relative;
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
    }
</style>
