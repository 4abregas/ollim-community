<script lang="ts">
    import { dictionary, outputs } from "../../stores"
    import { translateText } from "../../utils/language"
    import T from "../helpers/T.svelte"
    import { getOutputKind, getMultiviewEligibleIds, getMultiviewSourceIds, MULTIVIEW_MAX } from "../helpers/outputKinds"
    import { updateMultiview } from "../helpers/outputSettings"
    import MaterialToggleSwitch from "../inputs/MaterialToggleSwitch.svelte"

    // the settings of a multiview (모아 보기) screen: which outputs it shows, and whether the names are shown

    export let outputId = ""

    $: output = $outputs[outputId]
    $: eligible = getMultiviewEligibleIds($outputs, outputId)
    // without a saved list every output is shown (new ones included); the list is saved once the selection is changed
    $: chosen = getMultiviewSourceIds($outputs, outputId)
    $: selectedCount = chosen.length

    function setChosen(id: string, on: boolean) {
        const next = eligible.filter((a) => (a === id ? on : chosen.includes(a)))
        updateMultiview(outputId, { outputs: next })
    }

    function kindLabel(id: string, _updater: any) {
        const out = $outputs[id]
        if (out?.invisible && out?.rtmp) return "output.is_live"
        return getOutputKind(out) === "stage" ? "menu.stage" : "controls.audience"
    }
</script>

{#if output?.multiview}
    <div class="sources">
        <div class="head">
            <span class="title"><T id="outputs_page.multiview_sources" /></span>
            <span class="hint"><T id="outputs_page.multiview_sources_hint" /></span>
        </div>

        {#if eligible.length}
            <div class="list">
                {#each eligible as id (id)}
                    <label class="row">
                        <span class="name">{$outputs[id]?.name || translateText("main.unnamed", $dictionary)}</span>
                        <span class="kind"><T id={kindLabel(id, $outputs)} /></span>
                        <input type="checkbox" checked={chosen.includes(id)} on:change={(e) => setChosen(id, e.currentTarget.checked)} />
                    </label>
                {/each}
            </div>
        {:else}
            <p class="note"><T id="outputs_page.multiview_no_source" /></p>
        {/if}

        {#if selectedCount > MULTIVIEW_MAX}
            <p class="note warn"><T id="outputs_page.multiview_limit" /></p>
        {/if}
    </div>

    <MaterialToggleSwitch label="outputs_page.multiview_names" description="outputs_page.multiview_names_hint" checked={output.multiview.showNames !== false} defaultValue={true} on:change={(e) => updateMultiview(outputId, { showNames: e.detail })} />
{/if}

<style>
    .sources {
        margin: 8px 0 10px;
    }
    .head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 6px;
    }
    .title {
        font-weight: bold;
    }
    .hint {
        opacity: 0.6;
        font-size: 0.85em;
    }

    .list {
        border: 1px solid var(--primary-lighter);
        border-radius: 4px;
        background-color: var(--primary);
    }
    .row {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 12px;
        cursor: pointer;
    }
    .row + .row {
        border-top: 1px solid var(--primary-lighter);
    }
    .row:hover {
        background-color: var(--hover);
    }
    .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .kind {
        flex: none;
        font-size: 0.75em;
        opacity: 0.6;
    }
    .row input {
        flex: none;
        width: 16px;
        height: 16px;
        accent-color: var(--secondary);
        cursor: pointer;
    }

    .note {
        padding: 6px 4px 0;
        font-size: 0.85em;
        opacity: 0.7;
    }
    .note.warn {
        color: var(--status-warning);
        opacity: 1;
    }
</style>
