<script lang="ts">
    import Wordmark from "../main/Wordmark.svelte"
    import { activePage, activeProfile, activeProject, os, profiles, projects, saved } from "../../stores"
    import { settingsTabs } from "../../values/tabs"
    import { isSettingsBlocked } from "../../utils/settingsAccess"
    import { TOP_BAR_HEIGHT } from "../../utils/common"
    import T from "../helpers/T.svelte"
    import { openProject } from "../show/project"
    import ScreenModeSwitch from "./ScreenModeSwitch.svelte"

    export let isWindows = false

    $: current = $projects[$activeProject || ""]
    $: projectList = Object.entries($projects)
        .filter(([_id, project]) => project && !project.archived && !project.deleted)
        .sort((a, b) => (b[1].used || b[1].created || 0) - (a[1].used || a[1].created || 0))

    // restricted profiles without any settings tab have no settings button (same as the expert toolbar)
    $: profile = $profiles[$activeProfile || ""]
    $: settingsDisabled = !!profile && isSettingsBlocked(profile.access.settings, settingsTabs)

    let open = false
    function choose(id: string) {
        open = false
        if (id !== $activeProject) openProject(id)
    }

    function toggleSettings(e: MouseEvent) {
        ;(e.currentTarget as HTMLElement).blur()
        activePage.set($activePage === "settings" ? "show" : "settings")
    }

    function releaseFocus(e: MouseEvent) {
        ;(e.target as HTMLElement)?.closest?.("button")?.blur()
    }

    function mousedown(e: MouseEvent) {
        if (!(e.target as HTMLElement)?.closest?.(".switcher")) open = false
    }
    function keydown(e: KeyboardEvent) {
        if (open && e.key === "Escape") {
            open = false
            e.stopPropagation()
        }
    }
</script>

<svelte:window on:mousedown={mousedown} on:keydown|capture={keydown} />

<div class="top" class:drag={!isWindows} style="--top-bar-height: {TOP_BAR_HEIGHT}px;" role="none" on:click={releaseFocus}>
    {#if $os.platform === "darwin"}<span class="trafficLights"></span>{/if}
    {#if !$saved && $os.platform !== "win32"}<div class="unsaved" />{/if}

    <h1 class="appName"><Wordmark /></h1>

    <div class="switcher">
        <button class="playlist" class:open on:click={() => (open = !open)}>
            <small><T id="easy.playlist" /></small>
            <strong>{current?.name || "—"}</strong>
            <span class="arrow">▾</span>
        </button>
        {#if open}
            <div class="menu">
                {#each projectList as [id, project]}
                    <button class:active={id === $activeProject} on:click={() => choose(id)}>{project.name}</button>
                {:else}
                    <p><T id="easy.no_playlist" /></p>
                {/each}
            </div>
        {/if}
    </div>

    <span class="spacer"></span>

    <ScreenModeSwitch />

    {#if !settingsDisabled}
        <button class="settings" class:on={$activePage === "settings"} on:click={toggleSettings}><T id="easy.settings" /></button>
    {/if}
</div>

<style>
    .top {
        position: relative;
        display: flex;
        align-items: center;
        gap: 14px;
        z-index: 30;
        min-height: var(--top-bar-height);
        height: var(--top-bar-height);
        padding: 0 16px 0 0;
        border-bottom: 1px solid var(--primary-darkest);
    }
    .top.drag {
        -webkit-app-region: drag;
    }
    .top.drag :global(button) {
        -webkit-app-region: no-drag;
    }
    .trafficLights {
        flex: none;
        width: 78px;
    }
    .unsaved {
        position: absolute;
        left: 0;
        height: 100%;
        width: 5px;
        background-color: var(--red);
    }
    .appName {
        color: var(--text);
        padding: 0 4px 0 12px;
        font-size: 1.8em;
        white-space: nowrap;
    }
    .spacer {
        flex: 1;
    }

    .switcher {
        position: relative;
        min-width: 0;
    }
    button {
        color: var(--text);
        cursor: pointer;
    }
    .playlist {
        display: flex;
        align-items: baseline;
        gap: 8px;
        max-width: 340px;
        padding: 6px 14px;
        font-size: 1em;
        background-color: var(--primary-darker);
        border: 1px solid var(--primary-lighter);
        border-radius: 8px;
    }
    .playlist small {
        opacity: 0.6;
        white-space: nowrap;
    }
    .playlist strong {
        font-size: 1.05em;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .playlist:hover,
    .playlist.open {
        background-color: var(--hover);
    }
    .menu {
        position: absolute;
        top: calc(100% + 6px);
        left: 0;
        min-width: 100%;
        max-height: 60vh;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        padding: 4px;
        background-color: var(--primary-darker);
        border: 1px solid var(--primary-lighter);
        border-radius: 8px;
    }
    .menu button {
        text-align: left;
        padding: 8px 12px;
        border: none;
        border-radius: 6px;
        background: transparent;
        white-space: nowrap;
    }
    .menu button:hover {
        background-color: var(--hover);
    }
    .menu button.active {
        background-color: var(--secondary);
        color: var(--secondary-text, #1b1b1d);
    }
    .menu p {
        padding: 8px 12px;
        opacity: 0.6;
    }

    .settings {
        padding: 6px 14px;
        font-size: 0.95em;
        background: transparent;
        border: 1px solid var(--primary-lighter);
        border-radius: 8px;
    }
    .settings:hover {
        background-color: var(--hover);
    }
    .settings.on {
        background-color: var(--secondary);
        color: var(--secondary-text, #1b1b1d);
        border-color: var(--secondary);
    }

    @media screen and (max-width: 1000px) {
        .appName {
            display: none;
        }
    }
</style>
