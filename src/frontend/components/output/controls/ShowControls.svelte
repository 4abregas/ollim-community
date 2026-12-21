<script lang="ts">
    import type { TabsObj } from "../../../../types/Tabs"
    import { activeProfile, activeShow, focusMode, labelsDisabled, openToolsTab, profiles, special } from "../../../stores"
    import { getAccess } from "../../../utils/profile"
    import Actions from "../../drawer/pages/Actions.svelte"
    import Timers from "../../drawer/timers/Timers.svelte"
    import T from "../../helpers/T.svelte"
    import Tabs from "../../main/Tabs.svelte"
    import Center from "../../system/Center.svelte"
    import ShowTools from "../../show/ShowTools.svelte"
    import ControlsAudio from "./ControlsAudio.svelte"
    import ControlsInputs from "./ControlsInputs.svelte"
    import ControlsMessage from "./ControlsMessage.svelte"
    import ControlsOverlays from "./ControlsOverlays.svelte"
    import ControlsStage from "./ControlsStage.svelte"

    // 소리 · 스테이지 · 타이머 · 메시지 · 프롭 · 영상 입력 · 매크로 · presentation tools
    // (a profile can hide a section: its tab is removed; the same access ids as the drawer / stage pages)
    const sections: { [id: string]: { name: string; icon: string; access?: string } } = {
        audio: { name: "tabs.audio", icon: "audio", access: "audio" },
        stage: { name: "menu.stage", icon: "stage", access: "stage" },
        timers: { name: "tabs.timers", icon: "timer", access: "timers" },
        message: { name: "controls.message", icon: "message" },
        overlays: { name: "tabs.overlays", icon: "overlays", access: "overlays" },
        inputs: { name: "controls.video_input", icon: "camera", access: "media" },
        macros: { name: "controls.macros", icon: "actions", access: "actions" },
        tools: { name: "controls.tools", icon: "slide" }
    }
    $: tabs = buildTabs($activeProfile, $profiles)
    function buildTabs(_profile: any, _profiles: any): TabsObj {
        const result: TabsObj = {}
        Object.entries(sections).forEach(([id, a]) => {
            result[id] = { name: a.name, icon: a.icon, remove: !!a.access && getAccess(a.access).global === "none" }
        })
        return result
    }

    // the selected tab is stored with the other interface settings
    let active: string = $special.showControlsTab && sections[$special.showControlsTab] ? $special.showControlsTab : "audio"
    $: syncFromStore($special.showControlsTab)
    function syncFromStore(id: string) {
        if (id && tabs[id] && !tabs[id].remove && id !== active) active = id
    }
    // a hidden tab (profile) cannot stay selected
    $: if (tabs[active]?.remove) active = Object.keys(tabs).find((id) => !tabs[id].remove) || "tools"
    $: persist(active)
    function persist(id: string) {
        if (id && id !== $special.showControlsTab) special.update((a) => ({ ...a, showControlsTab: id }))
    }

    // narrow column: icons only (the tab names stay as tooltips)
    let width = 384
    $: labels = width >= 372 && !$labelsDisabled

    // the presentation header opens group / metadata / media info: those live in the last tab
    $: if (["groups", "metadata", "media"].includes($openToolsTab)) active = "tools"

    $: isShow = !!$activeShow && ($activeShow.type === "show" || $activeShow.type === undefined)
</script>

{#if !$focusMode}
    <div class="controls border" bind:clientWidth={width}>
        <Tabs {tabs} bind:active labels={false} activeLabelOnly={labels} ignoreOpenToolsTab />

        <div class="content">
            {#if active === "audio"}
                <ControlsAudio />
            {:else if active === "stage"}
                <ControlsStage />
            {:else if active === "timers"}
                <Timers searchValue="" compact />
            {:else if active === "message"}
                <ControlsMessage />
            {:else if active === "overlays"}
                <ControlsOverlays />
            {:else if active === "inputs"}
                <ControlsInputs />
            {:else if active === "macros"}
                <Actions searchValue="" />
            {:else if active === "tools"}
                {#if isShow}
                    <ShowTools embedded />
                {:else}
                    <Center faded>
                        <T id="controls.tools_empty" />
                    </Center>
                {/if}
            {/if}
        </div>
    </div>
{/if}

<style>
    .controls {
        display: flex;
        flex-direction: column;
        flex: 1 1 0;
        min-height: 170px;
        overflow: hidden;
    }

    .content {
        position: relative;
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        overflow: hidden;
        background-color: var(--primary-darker);
    }
    .controls :global(.tabs) {
        flex-wrap: nowrap;
    }
    .controls :global(.tabs button) {
        padding: 0.3em 0.2em;
        gap: 3px;
        font-size: 0.82em;
    }
</style>
