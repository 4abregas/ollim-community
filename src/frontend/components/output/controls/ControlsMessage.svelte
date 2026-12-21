<script lang="ts">
    import { onDestroy } from "svelte"
    import { audienceMessage, dictionary, outLocked, special } from "../../../stores"
    import { translateText } from "../../../utils/language"
    import Icon from "../../helpers/Icon.svelte"
    import T from "../../helpers/T.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import MaterialTextarea from "../../inputs/MaterialTextarea.svelte"
    import { MESSAGE_MAX_LENGTH, deleteSavedMessage, getMessageDuration, hideMessage, messageDurations, saveMessage, setMessageDuration, showMessage, type SavedMessage } from "../messages"

    // 메시지: a short notice on the bottom of the audience screens (text on a solid band). Saved messages and the duration are kept with the other settings.

    // start from the message that is showing (the tab is rebuilt when switching tabs)
    let text = $audienceMessage?.text || ""

    $: duration = readDuration($special)
    const readDuration = (_special: any) => getMessageDuration()
    $: saved = (Array.isArray($special.messages) ? $special.messages : []) as SavedMessage[]

    $: current = $audienceMessage
    // a typed message that is not in the saved list has no row to show its time
    $: unsavedShowing = !!current && !saved.some((m) => m.text === current?.text)
    const isShowing = (message: typeof current, savedText: string) => !!message && message.text === savedText

    // remaining time of the shown message
    let now = Date.now()
    const timer = setInterval(() => (now = Date.now()), 500)
    onDestroy(() => clearInterval(timer))
    function remaining(endsAt: number, _now: number) {
        const s = Math.max(0, Math.ceil((endsAt - _now) / 1000))
        return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0")
    }

    function show(value: string) {
        if ($outLocked) return
        showMessage(value, duration)
    }
</script>

<div class="message">
    <div class="compose">
        <MaterialTextarea label="controls.message_label" rows={2} maxlength={MESSAGE_MAX_LENGTH} bind:value={text} />
        <div class="buttons">
            <MaterialButton variant="contained" style="flex: 1;" disabled={!text.trim() || $outLocked} on:click={() => show(text)}>
                <T id="controls.message_show" />
            </MaterialButton>
            <MaterialButton variant="outlined" style="flex: 1;" disabled={!current || $outLocked} on:click={hideMessage}>
                <T id="controls.message_hide" />
            </MaterialButton>
        </div>
        {#if unsavedShowing && current?.endsAt}
            <p class="remainLine"><T id="controls.message_showing" replace={[remaining(current.endsAt, now)]} /></p>
        {/if}
        <div class="durations">
            {#each messageDurations as d}
                <MaterialButton class="chip" isActive={duration === d.seconds} on:click={() => setMessageDuration(d.seconds)}>
                    <T id={d.label} />
                </MaterialButton>
            {/each}
        </div>
    </div>

    <div class="listHead">
        <span class="label"><T id="controls.message_saved" /></span>
        <MaterialButton class="saveBtn" disabled={!text.trim()} on:click={() => saveMessage(text)}>
            <T id="controls.message_save" />
        </MaterialButton>
    </div>

    <div class="list">
        {#each saved as m (m.id)}
            {@const on = isShowing(current, m.text)}
            <div class="row" class:on>
                <span class="text">{m.text}</span>
                {#if on && current?.endsAt}<span class="remain"><T id="controls.message_showing" replace={[remaining(current.endsAt, now)]} /></span>{/if}
                <MaterialButton class="rowBtn" disabled={$outLocked} on:click={() => (on ? hideMessage() : show(m.text))}>
                    <T id={on ? "controls.message_hide" : "controls.message_show"} />
                </MaterialButton>
                <button class="delete" title={translateText("controls.message_delete", $dictionary)} on:click={() => deleteSavedMessage(m.id)}>
                    <Icon id="close" size={0.8} white />
                </button>
            </div>
        {/each}
    </div>
</div>

<style>
    .message {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        overflow-y: auto;
    }

    .compose {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 8px 10px;
        border-bottom: 1px solid var(--primary-lighter);
    }
    .buttons {
        display: flex;
        gap: 6px;
    }
    .remainLine {
        margin: 0;
        text-align: end;
        font-size: 0.8em;
        opacity: 0.8;
    }
    .durations {
        display: flex;
        gap: 4px;
    }
    .durations :global(.chip) {
        flex: 1;
        padding: 0.2em 0.4em;
        font-size: 0.85em;
        border-radius: 4px;
        background-color: var(--primary);
    }

    .listHead {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        padding: 6px 10px 2px;
    }
    .label {
        opacity: 0.7;
        font-size: 0.85em;
    }
    .listHead :global(.saveBtn) {
        padding: 0.2em 0.6em;
        font-size: 0.85em;
    }

    .list {
        display: flex;
        flex-direction: column;
        padding: 2px 10px 8px;
    }
    .row {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 3px 0;
        border-bottom: 1px solid var(--primary-darkest);
    }
    .row.on .text {
        color: var(--secondary);
        font-weight: bold;
    }
    .text {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .remain {
        flex: none;
        font-size: 0.8em;
        opacity: 0.8;
    }
    .row :global(.rowBtn) {
        flex: none;
        padding: 0.2em 0.7em;
        font-size: 0.85em;
        border-radius: 4px;
        background-color: var(--primary);
    }
    .delete {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        padding: 0;
        border: none !important;
        border-radius: 4px;
        box-shadow: none;
        background: transparent !important;
        opacity: 0.7;
    }
    .delete:hover {
        opacity: 1;
    }
</style>
