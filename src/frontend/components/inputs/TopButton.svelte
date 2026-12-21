<script lang="ts">
    import { createEventDispatcher } from "svelte"
    import { activeEdit, activePage, activeShow, dictionary, editHistory, editMode, labelsDisabled, shows, special } from "../../stores"
    import { translateText } from "../../utils/language"
    import Icon from "../helpers/Icon.svelte"
    import T from "../helpers/T.svelte"
    import MaterialButton from "./MaterialButton.svelte"

    // top toolbar button: icon above the label
    // page buttons (show/edit/stage/settings) switch the page, custom buttons only dispatch "click"
    export let id: string
    export let icon = "" // default: same as id
    export let label = "" // translation id, default: menu.{id}
    export let title = "" // tooltip text, default: the page title with its number key
    export let custom = false
    export let isActive: boolean | null = null // default: the page is the active page
    export let red = false
    export let disabled = false
    export let hideLabel: null | boolean = null
    $: showLabel = hideLabel === null ? !$labelsDisabled : !hideLabel

    const keys = { show: 1, edit: 2, stage: 3, outputs: 4, settings: 5 }

    $: active = isActive === null ? $activePage === id : isActive
    $: tooltip = title || translateText(`menu._title_${id}${$special.numberKeys ? "" : ` [${keys[id]}]`}`, $dictionary)

    const dispatch = createEventDispatcher()
    function click() {
        if (custom) {
            dispatch("click")
            return
        }

        // leave the text edit (reflow) mode
        if (id === "edit" && $editMode === "text_edit") editMode.set("default")

        activePage.set(id as any)

        if (id === "edit") openActiveShow()
    }

    function openActiveShow() {
        let showIsActive = $activeShow && ($activeShow.type || "show") === "show"
        let noEditSlide = $activeEdit.slide === null || $activeEdit.slide === undefined
        if (showIsActive && !$activeEdit.id) openEdit()
        else if (showIsActive && noEditSlide) updateEditItem()
        else if (showIsActive && $activeEdit.showId && $activeEdit.showId !== $activeShow?.id) openEdit()

        function updateEditItem() {
            return // more annoying than helpful
            // set to show if: media has been opened AND show has not been opened AND it's not locked
            if ($activeEdit.id && (!$editHistory.find((a) => $activeEdit.id === a.edit?.id) || $editHistory.find((a) => $activeShow?.id === a.show?.id))) return
            if ($shows[$activeShow?.id || ""]?.locked) return

            openEdit()
        }

        function openEdit() {
            activeEdit.set({ slide: $activeEdit.slide || 0, items: [], showId: $activeShow?.id })
        }
    }
</script>

<MaterialButton class="topButton" style="border-radius: 0;border-bottom: 2px solid var(--primary);flex-direction: column;gap: 3px;min-width: 58px;padding: 0.2em {showLabel ? '0.9em' : '1em'};" title={tooltip} isActive={active} {disabled} on:click={click} {red}>
    <Icon id={icon || id} size={1.5} white={active} />
    {#if showLabel}<span><T id={label || `menu.${id}`} /></span>{/if}
</MaterialButton>

<style>
    /* the active mode gets a flat, slightly lighter face with an accent line at the bottom */
    :global(button.topButton.isActive) {
        background-color: var(--primary-lighter) !important;
        color: var(--text) !important;
        border-bottom: 2px solid var(--secondary) !important;
    }
    :global(button.topButton.isActive.red) {
        background-color: var(--red) !important;
        border-bottom-color: var(--status-record) !important;
    }

    span {
        font-size: 0.78em;
        line-height: 1.1;
    }

    @media screen and (max-width: 750px) {
        span {
            display: none;
        }
    }
</style>
