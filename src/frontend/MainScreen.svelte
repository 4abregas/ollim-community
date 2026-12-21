<script lang="ts">
    import DrawTabs from "./components/draw/DrawTabs.svelte"
    import Navigation from "./components/edit/Navigation.svelte"
    import LazyLoad from "./components/helpers/LazyLoad.svelte"
    import ProfileChangerMenu from "./components/main/ProfileChangerMenu.svelte"
    import Top from "./components/main/Top.svelte"
    import EasyScreen from "./components/easy/EasyScreen.svelte"
    import EasyTop from "./components/easy/EasyTop.svelte"
    import { isEasyMode } from "./components/easy/screenMode"
    import Preview from "./components/output/preview/Preview.svelte"
    import SettingsTabs from "./components/settings/SettingsTabs.svelte"
    import Projects from "./components/show/Projects.svelte"
    import Show from "./components/show/Show.svelte"
    import ShowControls from "./components/output/controls/ShowControls.svelte"
    import StageLayouts from "./components/stage/StageLayouts.svelte"
    import OutputsPage from "./components/outputs/OutputsPage.svelte"
    import Resizeable from "./components/system/Resizeable.svelte"
    import Timeline from "./components/timeline/Timeline.svelte"
    import { get } from "svelte/store"
    import { activeEdit, activePage, activeProfile, activeProject, activeShow, activeStage, currentWindow, editMode, focusMode, loaded, os, projectView, resized, showChangeProfileMenu, showsCache, special } from "./stores"
    import { DEFAULT_WIDTH, RIGHT_PANEL_WIDTH } from "./utils/common"

    $: page = $activePage
    // MainLayout makes a new MainScreen whenever "easy screen body" changes, so this never changes in one instance.
    // Keeping it fixed stops an instance that is about to be destroyed from building the other screen first.
    const easyBody = get(isEasyMode) && get(activePage) !== "settings"
    // on the settings page the mode can change without a new instance (only the top bar differs)
    $: easy = easyBody || ($isEasyMode && page === "settings")
    // the 쉬운 화면 only has the presentation page and the settings
    $: if (easy && page !== "show" && page !== "settings") activePage.set("show")
    $: isWindows = !$currentWindow && $os.platform === "win32"
</script>

<div class="column">
    {#if easy}
        <EasyTop {isWindows} />
    {:else if !$focusMode}
        <Top {isWindows} />
    {/if}
    {#if easyBody}
        <EasyScreen />
        <!-- the shortcuts and slide timers stay in the main window -->
        <Preview headless easy />
    {:else}
        <div class="row">
            {#if page !== "outputs"}
                <Resizeable id="leftPanel">
                    <div class="left">
                        {#if page === "show"}
                            {#key $activeProfile}
                                <Projects />
                            {/key}
                        {:else if page === "edit"}
                            <Navigation />
                        {:else if page === "stage"}
                            <StageLayouts />
                        {:else if page === "draw"}
                            <DrawTabs />
                        {:else if page === "settings"}
                            <SettingsTabs />
                        {/if}
                    </div>
                </Resizeable>
            {/if}

            <div class="center">
                {#if page === "show"}
                    {#if $focusMode}
                        <LazyLoad component={() => import("./components/show/focus/FocusMode.svelte")} show={$focusMode} />
                    {:else}
                        <Show />
                    {/if}
                {:else if page === "edit"}
                    <LazyLoad component={() => import("./components/edit/Editor.svelte")} show={page === "edit"} />
                {:else if page === "draw"}
                    <LazyLoad component={() => import("./components/draw/Slide.svelte")} show={page === "draw"} />
                {:else if page === "settings"}
                    <LazyLoad component={() => import("./components/settings/Settings.svelte")} show={page === "settings"} />
                {:else if page === "stage"}
                    <LazyLoad component={() => import("./components/stage/StageLayout.svelte")} show={page === "stage"} />
                {:else if page === "outputs"}
                    <!-- full width: the output overview has its own settings column instead of the preview panel -->
                    <OutputsPage />
                {/if}
            </div>

            {#if page !== "outputs"}
                <Resizeable id="rightPanel" let:width side="right" defaultWidth={RIGHT_PANEL_WIDTH} minDragWidth={DEFAULT_WIDTH * 0.69}>
                    <div class="right" class:row={width > DEFAULT_WIDTH * 1.8}>
                        <Preview {easy} />
                        {#if page === "show"}
                            <ShowControls />
                        {:else if page === "edit"}
                            {#if $activeEdit.type === "media" || $activeEdit.type === "camera"}
                                <LazyLoad component={() => import("./components/edit/MediaTools.svelte")} show={$activeEdit.type === "media" || $activeEdit.type === "camera"} />
                            {:else if $activeEdit.type === "audio"}
                                <LazyLoad component={() => import("./components/edit/AudioTools.svelte")} show={$activeEdit.type === "audio"} />
                            {:else if $activeEdit.type === "effect"}
                                <LazyLoad component={() => import("./components/edit/EffectTools.svelte")} show={$activeEdit.type === "effect"} />
                            {:else if $activeEdit.type === "scene"}
                                <LazyLoad component={() => import("./components/edit/SceneTools.svelte")} show={$activeEdit.type === "scene"} />
                            {:else if $activeEdit.type === "overlay" || $activeEdit.type === "template" || $showsCache[$activeShow?.id || ""]}
                                {#if $focusMode || (($activeEdit.type || "show") === "show" && $editMode !== "default")}
                                    <!-- show nothing -->
                                {:else}
                                    <LazyLoad component={() => import("./components/edit/EditTools.svelte")} show={!$focusMode} />
                                {/if}
                            {/if}
                        {:else if page === "draw"}
                            <LazyLoad component={() => import("./components/draw/DrawSettings.svelte")} show={page === "draw"} />
                        {:else if page === "stage" && $activeStage.id}
                            <LazyLoad component={() => import("./components/stage/StageTools.svelte")} show={page === "stage" && !!$activeStage.id} />
                        {:else if page === "settings"}
                            <LazyLoad component={() => import("./components/settings/SettingsTools.svelte")} show={page === "settings"} />
                        {/if}
                    </div>
                </Resizeable>
            {:else}
                <!-- the 출력 page has no preview column, but the preview keeps the shortcuts and slide timers running -->
                <Preview headless />
            {/if}
        </div>
    {/if}

    {#if !easy && page === "show" && $special.projectTimelineActive && $activeProject && !$projectView}
        <Resizeable id="project_timeline" side="bottom" maxWidth={DEFAULT_WIDTH} minWidth={40}>
            {#key $activeProject}
                <Timeline type="project" isClosed={$resized.project_timeline <= 40} />
            {/key}
        </Resizeable>
    {/if}

    {#if !easy && $loaded && (page === "show" || page === "edit")}
        <LazyLoad component={() => import("./components/drawer/Drawer.svelte")} show={$loaded && (page === "show" || page === "edit")} />
    {/if}

    {#if $showChangeProfileMenu && $activeProfile !== null}
        <ProfileChangerMenu />
    {/if}
</div>

<style>
    .column,
    .row {
        display: flex;
        justify-content: space-between;
        /* background: var(--primary-darker); */
    }

    .column {
        flex-direction: column;
        flex: 1;
        min-height: 0;
    }

    .row {
        flex: 1;
        overflow: hidden;
    }

    .center {
        position: relative;

        flex: 1;
        background-color: var(--primary-darker);
        overflow: auto;

        scroll-behavior: smooth;
    }

    .left,
    .right {
        position: relative;

        display: flex;
        flex-direction: column;
        flex: 1;
        justify-content: space-between;
        overflow: hidden;
    }
    .right.row {
        flex-direction: row-reverse;
    }

    .right :global(.border) {
        border-top: 2px solid var(--primary-lighter);
    }
    .right.row :global(.border) {
        border: none;
        border-inline-end: 2px solid var(--primary-lighter);
        min-width: 50%;
    }

    /* wide split layout: the preview takes its half again */
    .right.row :global(#previewArea.showPage) {
        flex: 1;
        min-width: 50%;
        overflow-y: visible;
    }

    .right.row :global(.textfield .picker) {
        left: unset !important;
        right: 0;
    }
</style>
