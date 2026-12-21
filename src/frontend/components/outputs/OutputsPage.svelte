<script lang="ts">
    import { onDestroy, onMount } from "svelte"
    import { OUTPUT } from "../../../types/Channels"
    import { activeProfile, activeRename, currentOutputSettings, dictionary, outputs, profiles } from "../../stores"
    import { translateText } from "../../utils/language"
    import { send } from "../../utils/request"
    import { settingsTabs } from "../../values/tabs"
    import { isSettingsBlocked } from "../../utils/settingsAccess"
    import { keysToID } from "../helpers/array"
    import T from "../helpers/T.svelte"
    import { getAllOutputs } from "../helpers/output"
    import { createOutput } from "../helpers/outputSettings"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import { findMainWindowMonitor, findOutputMonitor, loadMonitors, type Monitor } from "./monitors"
    import ControlCard from "./ControlCard.svelte"
    import OutputCard from "./OutputCard.svelte"
    import OutputPanel from "./OutputPanel.svelte"

    // 출력 page: every output with what it currently shows and where it comes out. A view over the existing outputs, not an output engine.

    // a profile without access to Settings > Output only gets the overview (no settings form, add or delete)
    $: profile = $profiles[$activeProfile || ""]
    $: editable = !profile || (profile.access.settings?.display_settings !== "none" && !isSettingsBlocked(profile.access.settings, settingsTabs))

    // (reactive on the store; the helper sorts the same way as the settings list and puts the hidden live output last)
    $: list = outputsList($outputs)
    function outputsList(_updater: any) {
        return getAllOutputs().filter((a) => $outputs[a.id]) as ((typeof $outputs)[string] & { id: string })[]
    }

    // selection follows the output settings store
    $: selectedId = ($currentOutputSettings && $outputs[$currentOutputSettings] ? $currentOutputSettings : list[0]?.id) || ""
    $: if (selectedId && selectedId !== $currentOutputSettings) currentOutputSettings.set(selectedId)

    // elapsed time of the live card + monitor refresh
    let now = Date.now()
    let tick = 0
    const interval = setInterval(() => {
        now = Date.now()
        if (++tick % 3 === 0) refreshMonitors()
    }, 1000)
    onDestroy(() => clearInterval(interval))

    // monitors (checked again every few seconds and when the window gets focus: displays can be plugged in or out)
    let monitors: Monitor[] = []
    let mainMonitor: Monitor | null = null
    async function refreshMonitors() {
        const loaded = await loadMonitors()
        if (JSON.stringify(loaded) !== JSON.stringify(monitors)) monitors = loaded
        mainMonitor = findMainWindowMonitor(loaded)
    }
    onMount(refreshMonitors)

    async function identifyScreens() {
        await refreshMonitors()
        send(OUTPUT, ["IDENTIFY_SCREENS"], monitors)
        blur()
    }

    // same flow as the "new output" tab of Settings > Output
    async function addOutput(e: CustomEvent) {
        blur()
        await createOutput({ skipPopup: !!e.detail?.ctrl, currentOutputId: selectedId || undefined })
        activeRename.set(null) // no rename field on this page
    }

    // the page shortcuts (number keys) need the focus to leave the buttons
    function blur() {
        const elem = document.activeElement as HTMLElement | null
        if (elem && elem !== document.body && !elem.closest("input, textarea")) elem.blur()
    }

    // the monitor map: displays with the same bounds (mirrored) share one box
    interface MonitorGroup {
        key: string
        ids: string[]
        numbers: number[]
        bounds: Monitor["bounds"]
    }
    $: groups = groupMonitors(monitors)
    function groupMonitors(all: Monitor[]) {
        const result: MonitorGroup[] = []
        for (const monitor of all) {
            const key = `${monitor.bounds.x},${monitor.bounds.y},${monitor.bounds.width},${monitor.bounds.height}`
            const existing = result.find((a) => a.key === key)
            if (existing) {
                existing.ids.push(monitor.id)
                existing.numbers.push(monitor.number)
            } else result.push({ key, ids: [monitor.id], numbers: [monitor.number], bounds: monitor.bounds })
        }
        return result
    }

    $: minX = Math.min(...groups.map((a) => a.bounds.x))
    $: minY = Math.min(...groups.map((a) => a.bounds.y))
    $: totalW = Math.max(1, Math.max(...groups.map((a) => a.bounds.x + a.bounds.width)) - minX)
    $: totalH = Math.max(1, Math.max(...groups.map((a) => a.bounds.y + a.bounds.height)) - minY)
    // pixels per screen pixel: about 130px high, but no box smaller than 90x60 (the map scrolls when it gets wider than the page)
    const MAP_HEIGHT = 130
    $: scale = Math.max(MAP_HEIGHT / totalH, ...groups.map((a) => Math.max(90 / a.bounds.width, 60 / a.bounds.height)))

    $: selectedMonitor = $outputs[selectedId] ? findOutputMonitor($outputs[selectedId], monitors) : null
    function assigned(group: MonitorGroup, _updater: any) {
        return keysToID($outputs)
            .filter((a) => a.enabled && !a.invisible && group.ids.includes(findOutputMonitor(a, monitors)?.id || ""))
            .map((a) => a.name || translateText("main.unnamed", $dictionary))
    }
    function groupNames(group: MonitorGroup, _updater: any) {
        return [...(mainMonitor && group.ids.includes(mainMonitor.id) ? [translateText("outputs_page.operator", $dictionary)] : []), ...assigned(group, $outputs)]
    }
</script>

<svelte:window on:focus={refreshMonitors} />

<div class="page">
    <div class="main">
        <div class="header">
            <h2><T id="outputs_page.title" /></h2>
            <span class="hint"><T id="outputs_page.hint" /></span>
            <span class="spacer" />
            <MaterialButton variant="outlined" icon="screen" on:click={identifyScreens}>
                <T id="outputs_page.identify" />
            </MaterialButton>
            {#if editable}
                <MaterialButton variant="outlined" icon="add" title="outputs_page.add" on:click={addOutput}>
                    <span class="addLabel"><T id="outputs_page.add" /></span>
                </MaterialButton>
            {/if}
        </div>

        <div class="grid">
            <!-- 조작 화면: always first, never selectable (not an output) -->
            <ControlCard index={1} monitor={mainMonitor} />
            {#each list as output, i (output.id)}
                <OutputCard {output} index={i + 2} {monitors} {now} selected={output.id === selectedId} on:select={() => currentOutputSettings.set(output.id)} />
            {/each}
        </div>

        <div class="monitors">
            <h3><T id="outputs_page.monitors" /></h3>
            <div class="monitorRow">
                {#if groups.length}
                    <div class="mapScroll">
                        <div class="map" style="width: {totalW * scale}px; height: {totalH * scale}px;">
                            {#each groups as group (group.key)}
                                {@const names = groupNames(group, $outputs)}
                                <div class="monitor" class:selected={!!selectedMonitor && group.ids.includes(selectedMonitor.id)} title={names.join(", ")} style="left: {(group.bounds.x - minX) * scale}px; top: {(group.bounds.y - minY) * scale}px; width: {group.bounds.width * scale}px; height: {group.bounds.height * scale}px;">
                                    <span class="num">{group.numbers.join(" · ")}</span>
                                    <span class="names">
                                        {#each names as name}<span>{name}</span>{/each}
                                    </span>
                                </div>
                            {/each}
                        </div>
                    </div>
                {/if}
                <p class="note"><T id="outputs_page.monitors_hint" /></p>
            </div>
        </div>
    </div>

    {#if editable}
        <div class="side">
            {#if selectedId}
                {#key selectedId}
                    <OutputPanel outputId={selectedId} />
                {/key}
            {/if}
        </div>
    {/if}
</div>

<style>
    .page {
        position: absolute;
        inset: 0;
        display: flex;
    }

    .main {
        flex: 1;
        min-width: 0;
        overflow-y: auto;
        padding: 16px 20px 24px;
    }

    .header {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 10px;
        margin-bottom: 14px;
    }
    .header h2 {
        color: var(--text);
        font-size: 1.3em;
    }
    .hint {
        opacity: 0.6;
        font-size: 0.9em;
    }
    .spacer {
        flex: 1;
    }

    .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(380px, 1fr));
        gap: 14px;
    }

    .monitors {
        margin-top: 18px;
        padding: 14px 16px;
        background-color: var(--primary);
        border: 1px solid var(--primary-lighter);
        border-radius: 6px;
    }
    .monitors h3 {
        color: var(--text);
        margin-bottom: 12px;
        font-size: 1em;
    }
    .monitorRow {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 24px;
    }
    .note {
        flex: 1;
        min-width: 220px;
        opacity: 0.6;
        font-size: 0.85em;
    }

    .mapScroll {
        flex: none;
        max-width: 100%;
        overflow-x: auto;
    }
    .map {
        position: relative;
    }
    .monitor {
        position: absolute;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        overflow: hidden;
        padding: 2px;
        background-color: var(--primary-darker);
        border: 2px solid var(--primary-lighter);
        border-radius: 4px;
        text-align: center;
    }
    .monitor.selected {
        border-color: var(--secondary);
    }
    .num {
        font-size: 1.6em;
        font-weight: bold;
        line-height: 1;
    }
    .names {
        display: flex;
        flex-direction: column;
        max-width: 100%;
        font-size: 0.72em;
        line-height: 1.2;
        opacity: 0.8;
    }
    .names span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .side {
        flex: none;
        width: 400px;
        min-height: 0;
        background-color: var(--primary-darker);
        border-inline-start: 2px solid var(--primary-lighter);
    }

    @media screen and (max-width: 1100px) {
        .hint,
        .addLabel {
            display: none;
        }
        .side {
            width: 340px;
        }
        .grid {
            grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
        }
    }
</style>
