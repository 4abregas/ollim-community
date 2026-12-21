<script lang="ts">
    import { routeAnnouncement } from "../helpers/announcements"
    import { EXPORT } from "../../../types/Channels"
    import { activePopup, activeShow, activeTagFilter, activeTriggerFunction, dictionary, editingProjectTemplate, focusMode, popupData, projectTemplates, projectView, quickTextCache, showsCache, special, usageLog } from "../../stores"
    import { translateText } from "../../utils/language"
    import { send } from "../../utils/request"
    import Shows from "../drawer/pages/Shows.svelte"
    import Icon from "../helpers/Icon.svelte"
    import { selectTextOnFocus } from "../helpers/inputActions"
    import { setOutput } from "../helpers/output"
    import { loadShows } from "../helpers/setShow"
    import { getLayoutRef } from "../helpers/show"
    import { updateOut } from "../helpers/showActions"
    import T from "../helpers/T.svelte"
    import InputRow from "../input/InputRow.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import MaterialToggleSwitch from "../inputs/MaterialToggleSwitch.svelte"
    import { addShowsToTarget, getAddTarget } from "./project"

    // the presentations of the selected library category (the old "shows" tab of the bottom drawer)
    export let active: string | null

    let searchValue = ""
    let firstMatch: null | any = null
    let count = 0
    let filterElem: HTMLInputElement | undefined

    // a new category starts with an empty filter
    $: if (active) searchValue = ""

    // Ctrl+F (drawer closed) / "add presentation" menu
    $: if ($activeTriggerFunction === "library_search") setTimeout(() => filterElem?.focus(), 10)

    // single space normalization
    $: searchValue = searchValue.trim().length ? searchValue.replace(/\s+/g, " ").replace(/^\s+/, "") : ""

    async function keydown(e: KeyboardEvent) {
        if (e.key === "Escape") {
            searchValue = ""
            filterElem?.blur()
            return
        }

        if (e.key !== "Enter" || e.shiftKey || e.altKey) return
        if (!searchValue.trim().length || !firstMatch || $focusMode) return

        let match = $activeShow?.data?.searchInput === true ? { id: $activeShow.id } : firstMatch

        // create from search
        if (match === "SEARCH_CREATE") {
            const name = searchValue.trim()
            quickTextCache.set({ name: name[0]?.toUpperCase() + name.slice(1), text: "", fromSearch: true })
            activePopup.set("show")
            return
        }

        const target = getAddTarget()
        if (!target) {
            // open the presentation
            activeShow.set({ id: match.id, type: "show" })
            return
        }

        // play
        if (e.ctrlKey || e.metaKey) {
            const showId = match.id
            await loadShows([showId])
            if (!$showsCache[showId]) return

            let layoutRef = getLayoutRef(showId)
            let firstEnabledIndex = layoutRef.findIndex((a) => !a.data.disabled)
            if (firstEnabledIndex === -1) return

            if (routeAnnouncement(showId, $showsCache[showId].settings.activeLayout, firstEnabledIndex)) return

            updateOut("active", firstEnabledIndex, layoutRef)
            setOutput("slide", { id: showId, layout: $showsCache[showId].settings.activeLayout, index: firstEnabledIndex })
            return
        }

        // add to the opened playlist (or the playlist template that is being edited)
        const length = target.project.shows?.length || 0
        const newIndex = target.isTemplate ? length : ($activeShow?.index ?? length - 1) + 1
        if (!addShowsToTarget([match.id], newIndex)) return

        filterElem?.select()
        if (!target.isTemplate) activeShow.set({ ...match, index: newIndex })
        searchValue = ""
    }

    // HEADER MENU (the options of the old drawer info panel)

    let menuOpen = false
    function mousedown(e: any) {
        if (!e.target.closest(".libraryDropdown") && !e.target.closest(".menuButton")) menuOpen = false
    }

    function updateSpecial(value: any, key: string) {
        special.update((a) => {
            if (!value) delete a[key]
            else a[key] = value

            return a
        })
    }

    let exportingUsageLog = false
    let usageLogExported = false
    function exportUsageLog() {
        exportingUsageLog = true
        setTimeout(() => {
            usageLogExported = true
            exportingUsageLog = false
        }, 1000)
        send(EXPORT, ["USAGE"], { content: $usageLog })
    }
    function resetUsageLog() {
        usageLog.set({ all: [] })
        usageLogExported = false
    }
</script>

<svelte:window on:mousedown={mousedown} />

<div class="header">
    {#if $editingProjectTemplate && $projectView}
        <!-- a playlist template is being edited: go back to it -->
        <MaterialButton style="width: 28px;height: 100%;padding: 0;" icon="back" iconSize={1} title={$projectTemplates[$editingProjectTemplate]?.name || "remote.projects"} on:click={() => projectView.set(false)} />
    {/if}
    <p style="flex: 1;">{translateText("library.show_count", $dictionary, [String(count)])}</p>

    {#if $activeTagFilter?.length}
        <MaterialButton style="height: 100%;padding: 0 8px;" title="meta.clear_tag_filter" on:click={() => activeTagFilter.set([])}>
            <Icon id="close" size={0.8} white />
            <span class="clearTag"><T id="meta.clear_tag_filter" /></span>
        </MaterialButton>
    {/if}

    <div class="menuButton">
        <MaterialButton style="width: 30px;height: 100%;padding: 0;{menuOpen ? '' : 'opacity: 0.8;'}" title="create_show.more_options" icon="more" on:click={() => (menuOpen = !menuOpen)} white={!menuOpen}>
            <span style="display: none;"></span>
        </MaterialButton>
    </div>

    {#if menuOpen}
        <div class="libraryDropdown">
            <MaterialToggleSwitch label="settings.transparent_slides" style="margin-bottom: 5px;" checked={$special.transparentSlides} defaultValue={false} on:change={(e) => updateSpecial(e.detail, "transparentSlides")} />

            <MaterialToggleSwitch label="settings.log_song_usage" checked={$special.logSongUsage || false} defaultValue={false} on:change={(e) => updateSpecial(e.detail, "logSongUsage")} />
            {#if $special.logSongUsage && $usageLog.all?.length}
                <InputRow>
                    <MaterialButton disabled={exportingUsageLog} style="width: 100%;" icon={usageLogExported ? "reset" : "export"} on:click={() => (usageLogExported ? resetUsageLog() : exportUsageLog())}>
                        <T id="actions.{usageLogExported ? 'reset' : 'export'}_usage_log" />
                    </MaterialButton>
                </InputRow>
            {/if}

            <MaterialButton
                variant="outlined"
                title="popup.cleaning_utility"
                style="margin-top: 5px;width: 100%;"
                on:click={() => {
                    menuOpen = false
                    popupData.set({ type: "shows" })
                    activePopup.set("cleaning_utility")
                }}
            >
                <Icon id="autofill" gradient />
                <T id="popup.cleaning_utility" />
            </MaterialButton>
        </div>
    {/if}
</div>

<div class="libraryList">
    <Shows {active} {searchValue} bind:firstMatch bind:count compact searchSelector=".library_filter" />
</div>

<div class="filter">
    <input bind:this={filterElem} class="edit library_filter" type="text" placeholder={translateText("library.filter", $dictionary)} bind:value={searchValue} on:keydown={keydown} use:selectTextOnFocus />
</div>

<style>
    .header {
        position: relative;
        z-index: 3;
        flex: none;
        display: flex;
        align-items: center;

        height: 30px;
        padding-inline-start: 12px;
        font-weight: 600;

        background-color: var(--primary-darkest);
        border-bottom: 1px solid var(--primary-lighter);
    }

    .libraryList {
        position: relative;
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        overflow: hidden;
    }

    .clearTag {
        font-size: 0.8em;
        font-weight: normal;
    }

    .libraryDropdown {
        position: absolute;
        top: 31px;
        right: 2px;
        width: 282px;
        padding: 8px;

        background-color: var(--primary-darkest);
        border-radius: 6px;
        border: 1px solid var(--primary-lighter);
        font-weight: normal;
    }

    .filter {
        display: flex;
        border-top: 1px solid var(--primary-lighter);
        background-color: var(--primary-darker);
    }

    .filter input {
        flex: 1;
        min-width: 0;
        height: 30px;
        padding: 0 10px;

        background-color: rgb(0 0 0 / 0.2);
        color: var(--text);
        font-size: 0.85em;
        font-family: inherit;
        border: none;
    }
    .filter input:focus {
        outline: 2px solid var(--secondary);
        outline-offset: -2px;
    }
    .filter input::placeholder {
        color: inherit;
        opacity: 0.4;
    }
</style>
