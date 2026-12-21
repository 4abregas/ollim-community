<script lang="ts">
    import { onDestroy } from "svelte"
    import { get } from "svelte/store"
    import { uid } from "uid"
    import { Main } from "../../../../types/IPC/Main"
    import { ToMain } from "../../../../types/IPC/ToMain"
    import { destroyMain, receiveToMain, sendMain } from "../../../IPC/main"
    import { audioFolders, audioPlaylists, drawerTabsData, effectsLibrary, media } from "../../../stores"
    import { translateText } from "../../../utils/language"
    import { getAccess } from "../../../utils/profile"
    import { keysToID, sortObject } from "../../helpers/array"
    import { deleteAction } from "../../helpers/clipboard"
    import { addDrawerFolder } from "../../helpers/dropActions"
    import Audio from "../../drawer/audio/Audio.svelte"
    import SubTabMenu from "./SubTabMenu.svelte"
    import SubTabPicker from "./SubTabPicker.svelte"
    import type { SubTabMenuItem } from "./subTabMenu"

    // the drawer's audio page (same content and shared selected category), without the category list
    $: active = $drawerTabsData.audio?.activeSubTab || "all"

    const profile = getAccess("audio")
    $: readOnly = profile.global === "read"

    $: favouritesLength = Object.values($media).filter((a) => a.audio && a.favourite).length
    $: options = [
        { id: "all", name: "category.all" },
        ...(favouritesLength || active === "favourites" ? [{ id: "favourites", name: "category.favourites" }] : []),
        { id: "inputs", name: "emitters.inputs" },
        { id: "metronome", name: "audio.metronome" },
        ...($effectsLibrary.length || active === "effects_library" ? [{ id: "effects_library", name: "category.sound_effects" }] : []),
        ...sortObject(keysToID($audioPlaylists), "name").map((a: any) => ({ id: a.id, name: a.name || "—" })),
        ...sortObject(keysToID($audioFolders), "name").map((a: any) => ({ id: a.id, name: a.name || "—" }))
    ]

    function change(e: CustomEvent<string>) {
        setActive(e.detail)
    }
    function setActive(id: string) {
        drawerTabsData.update((a) => {
            if (!a.audio) a.audio = { enabled: true, activeSubTab: id }
            else a.audio.activeSubTab = id
            return a
        })
    }

    let searchValue = ""

    // ⋮ menu (the same actions as the drawer's folder list and its right-click menu)
    $: playlist = $audioPlaylists[active]
    $: folder = playlist ? undefined : $audioFolders[active]

    const PICK_ID = uid()
    function addFolder() {
        sendMain(Main.OPEN_FOLDER, { channel: PICK_ID })
    }
    const listenerId = receiveToMain(ToMain.OPEN_FOLDER2, (data) => {
        if (data.channel !== PICK_ID || !data.path) return
        addDrawerFolder(data, "audio")
    })
    onDestroy(() => destroyMain(listenerId))

    function createPlaylist() {
        const playlistId = uid()
        audioPlaylists.update((a) => {
            a[playlistId] = { name: "", songs: [] }
            return a
        })
        setActive(playlistId)
        startRename(playlistId)
    }

    let renaming = false
    let renameValue = ""
    let renameId = ""
    // the id is passed explicitly: a just created playlist is not the reactive "active" yet
    function startRename(id: string = active) {
        const name = get(audioPlaylists)[id]?.name ?? get(audioFolders)[id]?.name ?? ""
        renameId = id
        renameValue = translateText(name)
        renaming = true
    }
    function rename(e: CustomEvent<string>) {
        renaming = false
        const id = renameId
        const value = e.detail
        // nothing is written if the name was not changed (a default folder keeps its default name)
        if (value === renameValue) return
        if ($audioPlaylists[id]) {
            audioPlaylists.update((a) => {
                a[id].name = value
                return a
            })
        } else if ($audioFolders[id]) {
            audioFolders.update((a) => {
                if (a[id].default) delete a[id].default
                a[id].name = value
                return a
            })
        }
    }

    function remove() {
        deleteAction({ id: "category_audio", data: [active] } as any)
    }
    function openInSystem() {
        const path = $audioFolders[active]?.path
        if (path) sendMain(Main.SYSTEM_OPEN, path)
    }

    $: menuItems = [
        { type: "title", label: "controls.menu_add" },
        { type: "item", label: "new.system_folder", desc: "controls.menu_add_folder_desc", disabled: readOnly, action: addFolder },
        { type: "item", label: "controls.menu_create_playlist", desc: "controls.menu_create_playlist_desc", disabled: readOnly, action: createPlaylist },
        ...(playlist || folder
            ? [
                  { type: "title", label: playlist ? "controls.menu_selected_playlist" : "controls.menu_selected_folder" },
                  { type: "item", label: "actions.rename", disabled: readOnly, action: () => startRename() },
                  { type: "item", label: "controls.menu_remove", desc: "controls.menu_remove_desc", danger: true, disabled: readOnly, action: remove },
                  ...(folder?.path ? [{ type: "item", label: "main.system_open", action: openInSystem }] : [])
              ]
            : [])
    ] as SubTabMenuItem[]
</script>

<SubTabPicker {options} {active} {renaming} {renameValue} on:change={change} on:rename={rename} on:renameCancel={() => (renaming = false)}>
    <SubTabMenu items={menuItems} />
</SubTabPicker>
<div class="audio">
    <Audio {active} {searchValue} />
</div>

<style>
    .audio {
        position: relative;
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
    }
</style>
