<script lang="ts">
    import { createEventDispatcher } from "svelte"
    import type { Option } from "../../../../types/Main"
    import Dropdown from "../../inputs/Dropdown.svelte"

    // compact replacement for the drawer's left category list: pick which category / folder to show
    export let options: Option[]
    export let active: string
    // rename the picked item in place (the ⋮ menu next to the picker starts it)
    export let renaming = false
    export let renameValue = ""

    const dispatch = createEventDispatcher()

    // the list is clipped by the panel: open it upward when there is no room below
    let up = false
    function measureUp(e: MouseEvent) {
        const el = e.currentTarget as HTMLElement
        const needed = Math.min(260, options.length * 32 + 10)
        up = window.innerHeight - el.getBoundingClientRect().bottom < needed + 80
    }

    $: current = options.find((a) => a.id === active) || options[0]

    let inputElem: HTMLInputElement | undefined
    $: if (renaming && inputElem) {
        inputElem.focus()
        inputElem.select()
    }
    let finished = false
    $: if (renaming) finished = false
    function finish(save: boolean) {
        if (finished) return
        finished = true
        if (save) dispatch("rename", inputElem?.value.trim() ?? "")
        else dispatch("renameCancel")
    }
    function keydown(e: KeyboardEvent) {
        if (e.key === "Enter") finish(true)
        else if (e.key === "Escape") finish(false)
    }
</script>

<div class="picker" on:mousedown|capture={measureUp}>
    {#if renaming}
        <input bind:this={inputElem} class="edit rename" type="text" value={renameValue} on:keydown={keydown} on:blur={() => finish(true)} />
    {:else}
        <Dropdown {options} value={current?.name || ""} activeId={current?.id || ""} {up} style="width: 100%;" on:click={(e) => dispatch("change", e.detail.id)} />
    {/if}
    <slot />
</div>

<style>
    .picker {
        position: relative;
        z-index: 5;
        display: flex;
        flex: none;
        gap: 4px;
        padding: 4px;
        background-color: var(--primary-darkest);
        border-bottom: 1px solid var(--primary-lighter);
    }
    .picker :global(.dropdownElem) {
        flex: 1;
        min-width: 0;
    }
    .picker :global(.dropdownElem button) {
        width: 100%;
    }

    .rename {
        flex: 1;
        min-width: 0;
        padding: 0 10px;
        height: 34px;
        background-color: rgb(0 0 0 / 0.2);
        color: var(--text);
        font-family: inherit;
        border: none;
        outline: 2px solid var(--secondary);
        outline-offset: -2px;
    }
</style>
