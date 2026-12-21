<script lang="ts">
    import { onDestroy } from "svelte"
    import { get } from "svelte/store"
    import { Main } from "../../../types/IPC/Main"
    import { ToMain } from "../../../types/IPC/ToMain"
    import { destroyMain, receiveToMain, sendMain } from "../../IPC/main"
    import { addToProject, addProjectItem } from "../../converters/project"
    import { activePopup, activeProject, activeShow, dictionary, outputs, playerVideos, popupData, projects, shows, showsCache, special } from "../../stores"
    import { newToast } from "../../utils/common"
    import { translateText } from "../../utils/language"
    import { audioExtensions, imageExtensions, videoExtensions } from "../../values/extensions"
    import { history } from "../helpers/history"
    import T from "../helpers/T.svelte"
    import { addShowsToTarget, isProjectReadOnly } from "../show/project"
    import { selectProjectShow } from "../helpers/showActions"
    import { getItemChip, getItemName } from "./itemInfo"
    import { getValidBrowsedIndex } from "./nextTarget"
    import { getAirIndex, getPrimaryOutputId } from "./easyFlow"

    $: project = $projects[$activeProject || ""]
    $: items = (project?.shows || []).map((a) => (a && typeof a === "object" ? a : { id: "", type: "section" as const }))
    $: readOnly = !$activeProject || isProjectReadOnly($activeProject)

    $: browsedIndex = $activeProject ? getValidBrowsedIndex(items, $activeShow) : null
    $: out = $outputs[getPrimaryOutputId($outputs)]?.out
    $: airIndex = getAirIndex(items, out, browsedIndex, $showsCache)

    // keep the browsed item in view
    let listElem: HTMLElement | undefined
    $: if (listElem && browsedIndex !== null) setTimeout(scrollToBrowsed, 30)
    function scrollToBrowsed() {
        ;(listElem?.querySelectorAll(".it")[browsedIndex ?? -1] as HTMLElement | undefined)?.scrollIntoView({ block: "nearest" })
    }

    function openItem(index: number) {
        // browsing only: nothing is sent to an output
        selectProjectShow(index)
    }

    // ADD / REMOVE / MOVE

    function save(data: any[], select: number | null) {
        const projectId = $activeProject
        if (!projectId) return
        history({ id: "UPDATE", newData: { key: "shows", data }, oldData: { id: projectId }, location: { page: "show", id: "project_ref" } })
        if (select === null) activeShow.set(null)
        else setTimeout(() => selectProjectShow(select))
    }

    function guard() {
        if (!$activeProject) {
            newToast("empty.project_select")
            return false
        }
        if (readOnly) {
            newToast("cloud.read_only")
            return false
        }
        return true
    }

    function removeSelected() {
        if (!guard() || browsedIndex === null || !items[browsedIndex]) return
        const data = items.filter((_a, i) => i !== browsedIndex)
        save(data, data.length ? Math.min(browsedIndex, data.length - 1) : null)
    }

    function move(offset: -1 | 1) {
        if (!guard() || browsedIndex === null) return
        const target = browsedIndex + offset
        if (target < 0 || target >= items.length) return
        const data = [...items]
        ;[data[browsedIndex], data[target]] = [data[target], data[browsedIndex]]
        save(data, target)
    }

    let menuOpen = false
    function toggleMenu(e: MouseEvent) {
        ;(e.currentTarget as HTMLElement).blur()
        menuOpen = !menuOpen
    }
    function mousedown(e: MouseEvent) {
        if (!(e.target as HTMLElement)?.closest?.(".addWrap")) menuOpen = false
    }
    function keydown(e: KeyboardEvent) {
        if (menuOpen && e.key === "Escape") {
            menuOpen = false
            e.stopPropagation()
        }
    }

    // existing flows only; none of them changes an output
    function addShow() {
        menuOpen = false
        if (!guard()) return
        popupData.set({
            action: "select_show",
            trigger: (id: string) => {
                const added = addShowsToTarget([id])
                if (added) setTimeout(() => selectProjectShow(added.index))
            }
        })
        activePopup.set("select_show")
    }

    function newShow() {
        menuOpen = false
        if (!guard()) return
        activePopup.set("show")
    }

    function importFiles() {
        menuOpen = false
        if (!guard()) return
        popupData.set({ mode: "project" })
        activePopup.set("import")
    }

    // media files: the same file dialog as the media pickers
    const PICK_ID = "easy_add_media"
    function addMedia() {
        menuOpen = false
        if (!guard()) return
        const filter = { name: translateText("easy.add_media", get(dictionary)), extensions: [...videoExtensions, ...imageExtensions, ...audioExtensions], id: "media" }
        sendMain(Main.OPEN_FILE, { channel: "MEDIA", id: PICK_ID, filter, multiple: true })
    }
    const listenerId = receiveToMain(ToMain.OPEN_FILE2, (data) => {
        if (data.id !== PICK_ID || data.channel !== "MEDIA" || !data.files?.length) return
        if (!guard()) return
        addToProject(null, data.files)
    })
    onDestroy(() => destroyMain(listenerId))

    // YouTube: the existing add popup stores the video, it is then added to the playlist
    let youtubeBefore: string[] | null = null
    function addYoutube() {
        menuOpen = false
        if (!guard()) return
        youtubeBefore = Object.keys($playerVideos)
        popupData.set({ active: "youtube" })
        activePopup.set("player")
    }
    $: if (youtubeBefore && !$activePopup) addNewYoutubeVideos()
    function addNewYoutubeVideos() {
        const before = youtubeBefore || []
        youtubeBefore = null
        const added = Object.entries(get(playerVideos)).filter(([id, video]) => !before.includes(id) && video?.id)
        if (!added.length || !get(activeProject) || isProjectReadOnly(get(activeProject)!)) return
        added.forEach(([id, video]) => addProjectItem({ id, type: "player", data: { type: video.type, id: video.id, name: video.name } }))
    }
</script>

<svelte:window on:mousedown={mousedown} on:keydown|capture={keydown} />

<div class="dock easyPlaylist">
    <h5>
        <T id="easy.playlist" />
        <span><T id="easy.playlist_hint" /></span>
    </h5>

    <div class="body">
        <div class="list" bind:this={listElem}>
            {#each items as item, i}
                {@const isAir = airIndex === i}
                {@const isBrowsed = browsedIndex === i}
                <button class="it" class:air={isAir} class:sel={isBrowsed && !isAir} class:section={item.type === "section"} on:click={() => openItem(i)}>
                    <i>{getItemChip(item, $shows && $showsCache && $special)}</i>
                    <span class="name">{getItemName(item, $shows && $playerVideos)}</span>
                    {#if isAir}
                        <span class="tag a"><T id="easy.tag_on_air" /></span>
                    {:else if isBrowsed}
                        <span class="tag s"><T id="easy.tag_browsing" /></span>
                    {/if}
                </button>
            {:else}
                <p class="empty"><T id={$activeProject ? "easy.playlist_empty" : "easy.no_playlist"} /></p>
            {/each}
        </div>

        <div class="bar">
            <div class="addWrap">
                <button class="add" disabled={readOnly} on:click={toggleMenu}>＋ <T id="easy.add" /></button>
                {#if menuOpen}
                    <div class="menu">
                        <button on:click={addShow}><T id="easy.add_show" /></button>
                        <button on:click={newShow}><T id="easy.add_new_show" /></button>
                        <button on:click={addMedia}><T id="easy.add_media" /></button>
                        <button on:click={importFiles}><T id="easy.add_import" /></button>
                        <button on:click={addYoutube}><T id="easy.add_youtube" /></button>
                    </div>
                {/if}
            </div>
            <button disabled={readOnly || browsedIndex === null} title={translateText("easy.remove", $dictionary)} on:click={removeSelected}>－</button>
            <button disabled={readOnly || browsedIndex === null || browsedIndex < 1} title={translateText("easy.move_up", $dictionary)} on:click={() => move(-1)}>▲</button>
            <button disabled={readOnly || browsedIndex === null || browsedIndex >= items.length - 1} title={translateText("easy.move_down", $dictionary)} on:click={() => move(1)}>▼</button>
        </div>
    </div>
</div>

<style>
    .dock {
        min-width: 0;
        min-height: 0;
        background-color: var(--primary);
        border: 1px solid var(--primary-lighter);
        border-radius: 8px;
        display: flex;
        flex-direction: column;
    }
    h5 {
        margin: 0;
        color: var(--text);
        padding: 7px 12px;
        font-size: 1em;
        background-color: var(--primary-darker);
        border-bottom: 1px solid var(--primary-lighter);
        border-radius: 8px 8px 0 0;
        display: flex;
        align-items: baseline;
        gap: 8px;
        white-space: nowrap;
    }
    h5 span {
        font-size: 0.8em;
        opacity: 0.6;
        font-weight: 400;
    }
    .body {
        padding: 8px;
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
    }
    .list {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
    }
    .empty {
        padding: 16px 8px;
        opacity: 0.6;
        text-align: center;
    }
    .it {
        display: flex;
        align-items: center;
        gap: 9px;
        width: 100%;
        padding: 0 10px;
        height: 34px;
        margin-bottom: 3px;
        border-radius: 7px;
        background-color: var(--primary-darker);
        color: var(--text);
        font-size: 1em;
        text-align: left;
        border: 2px solid transparent;
        white-space: nowrap;
        cursor: pointer;
    }
    .it:hover {
        background-color: var(--hover);
    }
    .it i {
        flex: none;
        min-width: 26px;
        max-width: 72px;
        height: 20px;
        padding: 0 6px;
        overflow: hidden;
        text-overflow: ellipsis;
        border-radius: 5px;
        background-color: var(--primary-lighter);
        color: var(--text);
        font: 700 10px/20px sans-serif;
        text-align: center;
    }
    .it .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    .it.section .name {
        opacity: 0.7;
        font-style: italic;
    }
    .it.air {
        border-color: var(--status-live);
    }
    .it.sel {
        background-color: var(--primary-lighter);
        border-color: var(--icon-color);
    }
    .tag {
        flex: none;
        font-size: 11px;
        font-weight: 700;
        border-radius: 10px;
        padding: 1px 8px;
    }
    .tag.a {
        background-color: var(--status-live);
        color: #06210f;
    }
    .tag.s {
        border: 1px solid var(--icon-color);
    }

    .bar {
        margin-top: 6px;
        display: flex;
        gap: 6px;
        border-top: 1px solid var(--primary-lighter);
        padding-top: 8px;
    }
    .bar > button,
    .addWrap {
        flex: 1;
        min-width: 0;
    }
    .addWrap {
        flex: 3;
        position: relative;
    }
    .bar button {
        width: 100%;
        height: 36px;
        border-radius: 7px;
        font-weight: 700;
        font-size: 1em;
        color: var(--text);
        border: 1px solid var(--primary-lighter);
        background-color: var(--primary-darker);
        cursor: pointer;
    }
    .bar button:hover:not(:disabled) {
        background-color: var(--hover);
    }
    .bar button:disabled {
        opacity: 0.4;
        cursor: default;
    }
    .bar .add {
        border: 2px dashed var(--secondary);
        color: var(--secondary);
        background: none;
    }
    .menu {
        position: absolute;
        bottom: calc(100% + 6px);
        left: 0;
        min-width: 100%;
        display: flex;
        flex-direction: column;
        padding: 4px;
        background-color: var(--primary-darker);
        border: 1px solid var(--primary-lighter);
        border-radius: 8px;
        z-index: 5;
    }
    .menu button {
        height: 36px;
        padding: 0 12px;
        border: none;
        text-align: left;
        font-weight: 600;
        white-space: nowrap;
    }
</style>
