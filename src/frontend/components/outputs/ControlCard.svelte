<script lang="ts">
    import { translateText } from "../../utils/language"
    import { dictionary } from "../../stores"
    import T from "../helpers/T.svelte"
    import type { Monitor } from "./monitors"

    // 조작 화면: the window you are looking at now. Shows on which monitor it is; it has no switch, cannot be selected for the settings panel and cannot be deleted.

    export let index = 1
    export let monitor: Monitor | null = null

    $: placeText = monitor ? translateText("outputs_page.this_window_monitor", $dictionary, [String(monitor.number)]) : translateText("outputs_page.this_window_unknown", $dictionary)
</script>

<div class="card" id="outputCard_control">
    <div class="head">
        <span class="number">{index}</span>
        <span class="name"><T id="outputs_page.operator" /></span>
        <span class="tag"><T id="outputs_page.this_window" /></span>
    </div>

    <!-- a simple drawing of the operator window: library, slides, output controls -->
    <div class="thumb" aria-hidden="true">
        <div class="bar"></div>
        <div class="body">
            <div class="block side"></div>
            <div class="block main"></div>
            <div class="block side"></div>
        </div>
    </div>

    <div class="chips"></div>

    <div class="foot">
        <span class="dot"></span>
        <span class="place">{placeText}</span>
    </div>
</div>

<style>
    .card {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
        padding: 10px;
        background-color: var(--primary);
        border: 2px dashed var(--primary-lighter);
        border-radius: 6px;
        cursor: default;
    }

    .head {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
    }
    .number {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background-color: var(--primary-lighter);
        font-size: 0.8em;
        font-weight: bold;
    }
    .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-weight: bold;
    }
    .tag {
        flex: none;
        padding: 1px 8px;
        border: 1px solid var(--primary-lighter);
        border-radius: 10px;
        font-size: 0.75em;
        white-space: nowrap;
        opacity: 0.8;
    }

    .thumb {
        display: flex;
        flex-direction: column;
        gap: 4%;
        width: 100%;
        aspect-ratio: 16 / 9;
        /* same height limit as the other cards */
        max-height: max(150px, 24vh);
        padding: 4%;
        box-sizing: border-box;
        overflow: hidden;
        background-color: var(--primary-darker);
        border-radius: 3px;
    }
    .bar {
        flex: none;
        height: 8%;
        border-radius: 2px;
        background-color: var(--primary-lighter);
    }
    .body {
        flex: 1;
        min-height: 0;
        display: flex;
        gap: 3%;
    }
    .block {
        border-radius: 2px;
        background-color: var(--primary-lighter);
        opacity: 0.55;
    }
    .block.side {
        flex: 1;
    }
    .block.main {
        flex: 2.4;
    }

    .chips {
        min-height: 18px;
        padding: 4px 10px 0;
    }

    .foot {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        font-size: 0.85em;
    }
    .dot {
        flex: none;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background-color: var(--connected);
    }
    .place {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        opacity: 0.8;
    }
</style>
