<script lang="ts">
    import Wordmark from "./Wordmark.svelte"
    import { activeDrawerTab, activeEdit, activePage, activeProfile, activeShow, dictionary, drawer, drawerOpenedInEdit, drawerTabsData, editMode, os, outputs, profiles, quickSearchActive, rtmpStatus, saved, shows } from "../../stores"
    import { DEFAULT_DRAWER_HEIGHT, TOP_BAR_HEIGHT } from "../../utils/common"
    import { translateText } from "../../utils/language"
    import { getAccess } from "../../utils/profile"
    import Icon from "../helpers/Icon.svelte"
    import { getLiveOutputId, getLiveState, toggleLive } from "../helpers/liveStream"
    import T from "../helpers/T.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import TopButton from "../inputs/TopButton.svelte"
    import ScreenModeSwitch from "../easy/ScreenModeSwitch.svelte"
    import { settingsTabs } from "../../values/tabs"
    import { isSettingsBlocked } from "../../utils/settingsAccess"

    export let isWindows = false

    $: show = $shows[$activeShow?.id || ""]
    $: showProfile = profile?.access.shows || {}
    $: isLocked = show?.locked || showProfile.global === "read" || showProfile[show?.category || ""] === "read"

    // && !$editHistory.length
    $: editDisabled = $activeEdit.id && ($activeEdit.type || "show") !== "show" ? false : $activeShow && ($activeShow?.type || "show") === "show" ? isLocked : $activeShow?.type === "pdf" || !$activeShow?.id

    // live (RTMP stream) button

    $: liveOutputId = getLiveOutputId($outputs)
    $: isStreaming = !!$outputs[liveOutputId]?.rtmpData?.streaming
    $: liveState = getLiveState(liveOutputId, $rtmpStatus, $outputs)
    $: liveStateLabel = liveState === "idle" ? "output.live_state_idle" : liveState === "connecting" ? "output.live_state_connecting" : liveState === "error" ? "output.live_state_error" : "output.live_state_live"

    // bottom drawer buttons (media / themes / scripture)

    const MIN_DRAWER_HEIGHT = 40
    $: drawerOpen = $drawer.height > MIN_DRAWER_HEIGHT

    // same conditions as the drawer tab list
    const tabAllowed = (tab: string, _updater: any = null) => getAccess(tab).global !== "none" && $drawerTabsData[tab]?.enabled !== false

    function openDrawerTab(tab: "media" | "templates" | "scripture", toggle = false) {
        // the drawer only exists on the presentation and edit pages
        if ($activePage !== "show" && $activePage !== "edit") activePage.set("show")

        if (toggle && drawerOpen && $activeDrawerTab === tab) {
            drawer.set({ height: MIN_DRAWER_HEIGHT, stored: $drawer.height })
            drawerOpenedInEdit.set(false)
            return
        }

        activeDrawerTab.set(tab)
        if (!drawerOpen) drawer.set({ height: $drawer.stored && $drawer.stored > MIN_DRAWER_HEIGHT ? $drawer.stored : DEFAULT_DRAWER_HEIGHT, stored: null })
        if ($activePage === "edit") drawerOpenedInEdit.set(true)
    }

    // text edit (reflow) is a mode of the edit page
    $: isShowActive = !!$activeShow && ($activeShow.type || "show") === "show"
    $: textEditLocked = isShowActive && !!isLocked
    $: textEditActive = $activePage === "edit" && $editMode === "text_edit"
    function toggleTextEdit() {
        if (textEditActive) {
            activePage.set("show")
            editMode.set("default")
            return
        }

        if (!isShowActive || textEditLocked) return
        // a leftover template/overlay/media editor must not be opened instead of the presentation
        if ($activeEdit?.showId !== $activeShow?.id || ($activeEdit.type || "show") !== "show") activeEdit.set({ slide: 0, items: [], showId: $activeShow?.id })
        editMode.set("text_edit")
        activePage.set("edit")
    }

    // disabled tabs

    let settingsDisabled = false
    $: profile = $profiles[$activeProfile || ""]
    $: settingsDisabled = !!profile && isSettingsBlocked(profile.access.settings, settingsTabs)

</script>

<div class="top" class:drag={!isWindows} style="--top-bar-height: {TOP_BAR_HEIGHT}px;">
    <span class="group left">
        {#if $os.platform === "darwin"}<span class="trafficLights"></span>{/if}
        {#if !$saved && $os.platform !== "win32"}
            <div class="unsaved" />
        {/if}
        <!-- logo -->
        <h1 class="appName"><Wordmark /></h1>

        <TopButton custom id="search" icon="search" label="main.search" title={translateText("main.quick_search", $dictionary)} on:click={() => quickSearchActive.set(true)} />
        {#if tabAllowed("templates", $drawerTabsData)}<TopButton custom id="templates" icon="templates" label="tabs.templates" title={translateText("tabs.templates", $dictionary)} isActive={drawerOpen && $activeDrawerTab === "templates"} on:click={() => openDrawerTab("templates")} />{/if}
    </span>

    <span class="group center">
        <TopButton id="show" />
        <TopButton id="edit" disabled={editDisabled} isActive={$activePage === "edit" && $editMode !== "text_edit"} />
        <TopButton custom id="reflow" icon="text_edit" label="menu.text_edit" title={translateText("menu.text_edit [Ctrl+Shift+T]", $dictionary)} disabled={(!isShowActive && !textEditActive) || textEditLocked} isActive={textEditActive} on:click={toggleTextEdit} />
        {#if tabAllowed("scripture", $drawerTabsData)}<TopButton custom id="scripture" icon="scripture" label="tabs.scripture" title={translateText("tabs.scripture", $dictionary)} isActive={drawerOpen && $activeDrawerTab === "scripture"} on:click={() => openDrawerTab("scripture")} />{/if}
        <TopButton id="stage" />
        <TopButton id="outputs" icon="display" />
    </span>

    <span class="group right">
        <ScreenModeSwitch compact />

        {#if tabAllowed("media", $drawerTabsData)}<TopButton custom id="media" icon="media" label="tabs.media" title={translateText("tabs.media", $dictionary)} isActive={drawerOpen && $activeDrawerTab === "media"} on:click={() => openDrawerTab("media", true)} />{/if}

        <MaterialButton class="topButton liveButton" style="border-radius: 0;border-bottom: 2px solid var(--primary);flex-direction: column;gap: 3px;min-width: 58px;padding: 0.2em 0.9em;" title={translateText(isStreaming ? liveStateLabel : liveOutputId ? "output.live_start" : "output.live_setup_tip", $dictionary)} isActive={isStreaming} red={isStreaming} on:click={toggleLive}>
            <Icon id="record" size={1.5} white />
            <span class="live_label"><T id={isStreaming && liveState !== "live" ? liveStateLabel : "output.is_live"} /></span>
        </MaterialButton>

        {#if !settingsDisabled}
            <TopButton id="settings" />
        {/if}
    </span>
</div>

<style>
    .top {
        position: relative;
        display: flex;
        justify-content: space-between;
        z-index: 30;
        min-height: var(--top-bar-height);
        height: var(--top-bar-height);

        border-bottom: 1px solid var(--primary-darkest);

        /* disabled because it's causing unexpected behaviour in Windows 11 */
        /* -webkit-app-region: drag; */
    }

    .group {
        display: flex;
        align-items: stretch;
    }
    /* the mode buttons stay centered between the two side groups */
    .group.left,
    .group.right {
        flex: 1;
        min-width: 0;
    }
    .group.right {
        justify-content: flex-end;
    }
    .group.left,
    .group.center {
        overflow: hidden;
    }
    /* room for the macOS window buttons */
    .trafficLights {
        flex: none;
        width: 78px;
    }
    .group.center {
        flex: none;
    }

    .top.drag {
        -webkit-app-region: drag;
    }

    .top.drag :global(button) {
        -webkit-app-region: no-drag;
    }

    .appName {
        color: var(--text);
        align-self: center;
        padding: 0 14px 0 10px;
        font-size: 1.8em;
        white-space: nowrap;
    }

    .live_label {
        display: flex;
        font-size: 0.78em;
        line-height: 1.1;
    }

    @media screen and (max-width: 750px) {
        .live_label {
            display: none;
        }
    }

    .unsaved {
        position: absolute;
        left: 0;
        height: 100%;
        width: 5px;
        background-color: var(--red);
    }

    @media screen and (max-width: 1000px) {
        .appName {
            display: none;
        }
    }
</style>
