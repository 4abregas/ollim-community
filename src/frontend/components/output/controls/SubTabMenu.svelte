<script lang="ts">
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import { translateText } from "../../../utils/language"
    import type { SubTabMenuItem as MenuItem } from "./subTabMenu"

    // the ⋮ menu next to the 소리 / 프롭 picker: groups of actions for the picked folder / category
    export let items: MenuItem[] = []
    export let disabled = false

    let open = false
    let self: HTMLDivElement

    function mousedown(e: MouseEvent) {
        if (open && !self?.contains(e.target as Node)) open = false
    }
    function run(item: MenuItem) {
        if (item.type !== "item" || item.disabled) return
        open = false
        item.action()
    }
</script>

<svelte:window on:mousedown={mousedown} />

<div class="menuWrap" bind:this={self}>
    <MaterialButton style="width: 34px;height: 34px;padding: 0;border: 1px solid var(--primary-lighter);{open ? 'border-color: var(--secondary);' : ''}" title="create_show.more_options" icon="more" {disabled} on:click={() => (open = !open)} white={!open}>
        <span style="display: none;"></span>
    </MaterialButton>

    {#if open}
        <div class="menu">
            {#each items as item}
                {#if item.type === "title"}
                    <div class="title">{translateText(item.label)}</div>
                {:else}
                    <button class="item" class:danger={item.danger} disabled={item.disabled} on:click={() => run(item)}>
                        <span class="label">{translateText(item.label)}</span>
                        {#if item.desc}<span class="desc">{translateText(item.desc)}</span>{/if}
                    </button>
                {/if}
            {/each}
        </div>
    {/if}
</div>

<style>
    .menuWrap {
        flex: none;
    }

    .menu {
        position: absolute;
        top: calc(100% - 2px);
        right: 4px;
        width: min(300px, calc(100% - 8px));
        max-height: 340px;
        overflow-y: auto;
        padding: 6px;

        background-color: var(--primary-darkest);
        border: 1px solid var(--primary-lighter);
        border-radius: 6px;
    }

    .title {
        padding: 6px 8px 2px;
        font-size: 0.72em;
        opacity: 0.55;
    }
    .title:not(:first-child) {
        margin-top: 4px;
        border-top: 1px solid var(--primary-lighter);
    }

    .item {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 1px;
        width: 100%;
        padding: 6px 8px;
        text-align: start;
        color: var(--text);
        background: transparent;
        border: none;
        border-radius: 4px;
        font-family: inherit;
    }
    .item:hover:not(:disabled) {
        background-color: var(--hover);
    }
    .item:disabled {
        opacity: 0.4;
        pointer-events: none;
    }
    .item .desc {
        font-size: 0.75em;
        opacity: 0.55;
    }
    .item.danger .label {
        color: var(--status-record-text);
    }
</style>
