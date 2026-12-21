<script lang="ts">
    import { translateText } from "../../../utils/language"
    import { registerPopupSubmit } from "../../../utils/popup"
    import { DEFAULT_STREAM_URL, liveBusy, liveDraft, liveError, runLiveSetup } from "../../helpers/liveStream"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import MaterialTextInput from "../../inputs/MaterialTextInput.svelte"

    registerPopupSubmit(save)

    let url = $liveDraft.url
    let key = $liveDraft.key

    function save() {
        if ($liveBusy) return
        // validation problems and failures are shown by the setup flow (this popup stays open or reopens with the same values)
        runLiveSetup(url, key)
    }
</script>

<p class="hint">{translateText("output.live_setup_hint")}</p>
<p class="hint caution">{translateText("output.live_key_caution")}</p>

<div class="fields">
    <MaterialTextInput label="output.stream_url" value={url} placeholder={DEFAULT_STREAM_URL} on:input={(e) => (url = e.detail)} pasteBtn />
    <MaterialTextInput label="output.stream_key" value={key} type="password" on:input={(e) => (key = e.detail)} pasteBtn autofocus />
</div>

{#if $liveError}
    <p class="error">{translateText($liveError)}</p>
{/if}

<MaterialButton variant="contained" disabled={$liveBusy} style="margin-top: 20px;width: 100%;" on:click={save}>
    {translateText($liveBusy ? "output.live_starting" : "output.save_and_start")}
</MaterialButton>

<style>
    .hint {
        opacity: 0.7;
        font-size: 0.9em;
        margin-bottom: 15px;
    }

    .caution {
        margin-top: -8px;
    }

    .fields {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .error {
        margin-top: 12px;
        /* --red is a 25% transparent red meant for backgrounds. A red mixed with the theme text colour stays readable on dark and light themes. */
        color: color-mix(in srgb, #ff3b3b 65%, var(--text));
        font-weight: 600;
        font-size: 0.9em;
    }
</style>
