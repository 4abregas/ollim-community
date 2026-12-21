<script lang="ts">
    export let compact = false

    import { special } from "../../stores"
    import T from "../helpers/T.svelte"
    import { setScreenMode } from "./screenMode"

    // [쉬운 화면 | 전문가 화면]: a missing setting means 전문가 화면
    $: easy = $special?.screenMode === "easy"

    function choose(e: MouseEvent, mode: "easy" | "expert") {
        ;(e.currentTarget as HTMLElement).blur()
        setScreenMode(mode)
    }
</script>

<div class="seg" class:compact role="group">
    <button class:on={easy} on:click={(e) => choose(e, "easy")}><T id="easy.mode_easy" /></button>
    <button class:on={!easy} on:click={(e) => choose(e, "expert")}><T id="easy.mode_expert" /></button>
</div>

<style>
    .seg {
        display: flex;
        align-self: center;
        margin: 0 8px;
        border: 1px solid var(--primary-lighter);
        border-radius: 9px;
        overflow: hidden;
        flex: none;
    }
    button {
        padding: 6px 14px;
        font-size: 0.9em;
        font-weight: 600;
        white-space: nowrap;
        color: var(--text);
        opacity: 0.7;
        background: transparent;
        border: none;
        cursor: pointer;
    }
    .compact button {
        padding: 4px 9px;
        font-size: 0.8em;
    }
    .compact {
        margin: 0 4px;
    }
    /* narrow toolbar: only the button that switches to the other screen is left */
    @media screen and (max-width: 1150px) {
        .compact button.on {
            display: none;
        }
        .compact button {
            opacity: 1;
        }
    }
    button:hover {
        opacity: 1;
        background-color: var(--hover);
    }
    button.on {
        opacity: 1;
        background-color: var(--secondary);
        color: var(--secondary-text, #1b1b1d);
        cursor: default;
    }
</style>
