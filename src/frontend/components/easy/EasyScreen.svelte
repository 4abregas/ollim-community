<script lang="ts">
    import { onMount } from "svelte"
    import { activeProject, activeShow, projects, shows, showsCache } from "../../stores"
    import { openProject } from "../show/project"
    import { hasFailedLoad, loadMissing } from "./easyFlow"
    import T from "../helpers/T.svelte"
    import EasyAir from "./EasyAir.svelte"
    import EasyControls from "./EasyControls.svelte"
    import EasySound from "./EasySound.svelte"
    import EasyPlaylist from "./EasyPlaylist.svelte"
    import EasySlides from "./EasySlides.svelte"
    import EasyStatus from "./EasyStatus.svelte"
    import { selectProjectShow } from "../helpers/showActions"

    // the 쉬운 화면: 다음 화면 | buttons | 지금 화면 on top, the playlist, slides, sound and control docks below, the status line at the bottom.

    // open the first item when a playlist is open but nothing is browsed yet
    onMount(() => {
        if ($activeProject && $projects[$activeProject]?.shows?.length && !$activeShow) selectProjectShow(0)
    })
    // a clicked button must not keep the keyboard focus: the space bar is 다음, not "click the last button again"
    function releaseFocus(e: MouseEvent) {
        ;(e.target as HTMLElement)?.closest?.("button")?.blur()
    }

    // no playlist open (or the open one was deleted): open the most recently used one
    $: if (!$activeProject || !$projects[$activeProject]) {
        const first = Object.entries($projects)
            .filter(([_id, project]) => project && !project.archived && !project.deleted)
            .sort((a, b) => (b[1].used || b[1].created || 0) - (a[1].used || a[1].created || 0))[0]
        if (first) openProject(first[0])
    }

    // the previews (next screen, slides) need the presentations of the playlist to be loaded
    $: missing = ($projects[$activeProject || ""]?.shows || []).filter((a) => a && typeof a === "object" && (a.type || "show") === "show" && a.id && $shows[a.id] && !$showsCache[a.id] && !hasFailedLoad(a.id)).map((a) => a.id)
    $: if (missing.length) loadMissing(missing)
</script>

<div class="easy" role="none" on:click={releaseFocus}>
    <EasyAir />

    <div class="low">
        <EasyPlaylist />
        <EasySlides />

        <div class="dock">
            <h5><T id="easy.sound" /></h5>
            <div class="body"><EasySound /></div>
        </div>
        <div class="dock">
            <h5><T id="easy.control" /></h5>
            <div class="body"><EasyControls /></div>
        </div>
    </div>

    <EasyStatus />
</div>

<style>
    .easy {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
        background-color: var(--primary-darkest);
        overflow: hidden;
    }
    .low {
        flex: none;
        height: clamp(250px, 42vh, 430px);
        display: grid;
        /* proportions of the mockup (330 : 786 : 250 : 270), with a minimum width each */
        grid-template-columns: minmax(220px, 330fr) minmax(260px, 786fr) minmax(150px, 250fr) minmax(170px, 270fr);
        gap: 8px;
        padding: 4px 16px 8px;
    }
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
    }
    .body {
        overflow-y: auto;
        padding: 8px;
        flex: 1;
        min-height: 0;
    }
</style>
