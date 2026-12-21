<script lang="ts">
    import { special } from "../../stores"
    import { isDarkTheme } from "../../utils/common"
    import Icon from "../helpers/Icon.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"

    export let side: "right" | "left" | "center" = "right"
    export let onlyOne = false
    export let gradient = false
    export let round = false
    export let arrow = false
    export let bottom = 10

    let open = false

    const light = !isDarkTheme()
    $: isOptimized = $special.optimizedMode
</script>

<!-- in:fade={{ duration: 80 }} -->
<div class="row {side}" class:isOptimized class:light class:onlyOne class:gradient class:round style="bottom: {bottom}px;{$$props.style || ''}" on:mousedown>
    {#if arrow}
        <MaterialButton style={open ? "" : "opacity: 0.6;"} class="expand" title={open ? "actions.close" : "create_show.more_options"} isActive={open} on:click={() => (open = !open)}>
            <Icon class="submenu_{open ? 'close' : 'open'}" id="arrow_back_modern" size={0.9} white={!open} />
        </MaterialButton>

        <div class="divider"></div>

        {#if open}
            <!-- transition:slide={{ duration: 500, axis: "x" }} -->
            <div class="menu">
                <slot name="menu" />
            </div>

            <!-- <div class="divider"></div> -->
        {/if}
    {/if}

    <slot {open} />
</div>

<style>
    .row {
        --size: 40px;
        --padding: 12px;

        display: flex;
        background-color: var(--primary-darkest);
        border: 1px solid var(--primary-lighter);

        height: var(--size);

        position: absolute;
        bottom: var(--padding);

        border-radius: var(--size);
        /* padding: 0 18px; */
        overflow: hidden;
        z-index: 199; /* over edit items */

        max-width: calc(100% - 22px);

        --background: color-mix(in srgb, var(--primary-darkest) 90%, transparent);
        background-color: var(--background);
        backdrop-filter: blur(3px);
    }
    .row.light {
        --background: rgba(225, 225, 225, 0.85);
    }
    .row:has(.overflow) {
        overflow: visible;
    }
    .row:has(.overflow-interact) {
        bottom: 0 !important;
        height: calc(var(--size) + var(--padding));
        border-radius: calc(var(--size) * 0.5);
        border: none;
        box-shadow: none;
        background: transparent;
        backdrop-filter: unset;
    }

    .row.round {
        border-radius: 50%;

        --size: 45px;
    }

    .row.right {
        right: var(--padding);
    }
    .row.left {
        left: var(--padding);
    }
    .row.center {
        left: 50%;
        transform: translateX(-50%);
    }

    .row :global(.divider) {
        height: 100%;
        width: 1px;
        background-color: var(--primary-lighter);
    }

    .row :global(button) {
        background-color: transparent !important;
        height: calc(var(--size) - 2px);
        /* aspect-ratio: 1; */
        padding: 0 12px !important;
        border-radius: 0;
    }
    .row.onlyOne :global(button) {
        padding: 0 20px !important;
    }
    .row.round :global(button) {
        aspect-ratio: 1;
        /* width: var(--size);
        height: var(--size); */
    }
    .row.round :global(button.isActive) {
        border: 2px solid var(--secondary) !important;
        border-radius: 50%;
        cursor: pointer;
    }

    .row :global(button.expand.isActive) {
        border: none !important;
        cursor: pointer;
    }
    .row :global(button.expand svg) {
        transition: 0.3s transform ease;
    }
    .row :global(button.expand.isActive svg) {
        transform: rotate(180deg);
    }

    .row.gradient :global(button) {
        font-size: 1em;

        border-radius: 50px;

        /* flat face with a thin neutral border */
        background: var(--primary-lighter) !important;
        border: 2px solid color-mix(in srgb, var(--primary-lighter) 82%, var(--text));

        transition: 0.2s background ease;
    }
    .row.gradient :global(button:not(.isActive):not(:disabled):hover),
    .row.gradient :global(button:not(.isActive):not(:disabled):active),
    .row.gradient :global(button:not(.isActive):not(:disabled):hover:active) {
        background: color-mix(in srgb, var(--primary-lighter) 90%, var(--text)) !important;
    }

    .menu {
        display: flex;
        flex-direction: column;
    }
</style>
