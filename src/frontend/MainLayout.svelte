<script lang="ts">
    import { onMount } from "svelte"
    import { customActionActivation } from "./components/actions/actions"
    import { isEasyMode } from "./components/easy/screenMode"
    import Detached from "./components/system/Detached.svelte"
    import Tipbar from "./components/main/Tipbar.svelte"
    import MainScreen from "./MainScreen.svelte"
    import { activePage, activeProfile, activeShow, profiles, resized } from "./stores"
    import { RIGHT_PANEL_WIDTH } from "./utils/common"
    import { isSettingsBlocked } from "./utils/settingsAccess"
    import { settingsTabs } from "./values/tabs"

    $: page = $activePage
    // a profile without any settings tab never gets the settings page
    $: settingsBlocked = !!$profiles[$activeProfile || ""] && isSettingsBlocked($profiles[$activeProfile || ""].access.settings, settingsTabs)
    $: if (settingsBlocked && page === "settings") activePage.set("show")

    // the unchanged default right width is too wide for a small window: narrow it once (a width the user chose is kept)
    onMount(() => {
        if ($resized.rightPanel !== RIGHT_PANEL_WIDTH) return
        const fitted = Math.max(300, Math.min(RIGHT_PANEL_WIDTH, Math.round(window.innerWidth * 0.3)))
        if (fitted !== RIGHT_PANEL_WIDTH) resized.set({ ...$resized, rightPanel: fitted })
    })

    let previousId = ""
    $: if ($activeShow?.id !== previousId) showOpened()
    function showOpened() {
        if (!$activeShow?.id || $activeShow?.type !== "show") return

        // allow show to actually open before triggering
        setTimeout(() => customActionActivation("show_opened"), 50)
        previousId = $activeShow?.id
    }
</script>

<!-- the 쉬운 화면 body and the 전문가 화면 body are two separate trees: the old one is destroyed at once (see Detached).
     The settings page is the same tree in both modes, so switching there keeps its state. -->
<div class="column">
    {#key $isEasyMode && page !== "settings"}
        <Detached component={MainScreen} />
    {/key}

    <Tipbar />
</div>

<style>
    .column {
        display: flex;
        flex-direction: column;
        height: 100%;
    }
</style>
