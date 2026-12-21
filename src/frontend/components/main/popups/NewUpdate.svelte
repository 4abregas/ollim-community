<script lang="ts">
    import { onMount } from "svelte"
    import { activePopup, outputDisplay, outputs, version } from "../../../stores"
    import { isOnAir, openDownloadPage, restartToInstall, startUpdateDownload, updateInfo } from "../../../utils/updates"
    import { formatReleaseNotes } from "../../../utils/updatePolicy"
    import { registerPopupSubmit } from "../../../utils/popup"
    import T from "../../helpers/T.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"

    // Enter = the main action of the current step
    registerPopupSubmit(mainAction)

    // re-check "on air" whenever outputs change (the buttons are blocked while a service is running)
    let onAir = false
    $: onAir = ($outputs, $outputDisplay, isOnAir())
    onMount(() => (onAir = isOnAir()))

    $: notes = formatReleaseNotes($updateInfo?.notes || "")
    $: phase = $updateInfo?.phase || "available"
    $: autoInstall = !!$updateInfo?.canAutoInstall

    function mainAction() {
        if (!$updateInfo) return activePopup.set(null)
        if (!autoInstall) return openDownloadPage()
        if (phase === "available" || phase === "error") return startUpdateDownload()
        if (phase === "downloaded") restartToInstall()
    }
</script>

<div class="versions">
    <span><T id="about.current_version" /> v{$version}</span>
    <span class="arrow">→</span>
    <span class="new">v{$updateInfo?.version}</span>
</div>

{#if autoInstall && onAir && phase !== "downloading"}
    <p class="warn"><T id="about.update_busy" /></p>
{/if}

{#if !autoInstall}
    <p class="info"><T id="about.update_manual_note" /></p>
    <MaterialButton variant="contained" icon="download" on:click={openDownloadPage}>
        <T id="about.download_latest" />
    </MaterialButton>
{:else if phase === "downloading"}
    <div class="progress">
        <div class="bar" style="width: {$updateInfo?.percent || 0}%;"></div>
    </div>
    <p class="info"><T id="about.update_downloading" /> {$updateInfo?.percent || 0}%</p>
{:else if phase === "downloaded"}
    <p class="info"><T id="about.update_ready" /></p>
    <MaterialButton variant="contained" icon="restart_alt" disabled={onAir} on:click={restartToInstall}>
        <T id="about.update_restart" />
    </MaterialButton>
{:else}
    {#if phase === "error"}
        <p class="warn"><T id={$updateInfo?.problem === "busy" ? "about.update_busy" : "about.update_error"} /></p>
    {/if}
    <MaterialButton variant="contained" icon="download" disabled={onAir} on:click={startUpdateDownload}>
        <T id="about.update_download" />
    </MaterialButton>
{/if}

{#if notes}
    <div class="changelog">
        <h3 style="color: var(--text);text-decoration: underline solid var(--secondary);"><T id="about.changes" /></h3>
        <div class="notes">{notes}</div>
    </div>
{/if}

<style>
    .versions {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 15px;
        color: var(--text);
    }
    .versions .arrow {
        color: var(--secondary);
        font-weight: bold;
    }
    .versions .new {
        font-weight: 600;
        color: var(--secondary);
    }

    .info,
    .warn {
        white-space: normal;
        overflow: visible;
        text-overflow: clip;
    }
    .info {
        max-width: 650px;
        font-size: 0.9em;
        margin-bottom: 10px;
    }
    .warn {
        max-width: 650px;
        font-size: 0.9em;
        margin-bottom: 10px;
        color: var(--secondary);
    }

    .progress {
        height: 10px;
        border-radius: 5px;
        background-color: var(--primary-darker);
        overflow: hidden;
        margin-bottom: 8px;
    }
    .bar {
        height: 100%;
        background-color: var(--secondary);
        transition: width 0.2s;
    }

    .changelog {
        margin-top: 20px;
        max-height: 300px;
        overflow-y: auto;

        padding: 20px;
        background-color: var(--primary-darker);
        border-radius: 8px;
    }
    .notes {
        white-space: pre-wrap;
        line-height: 1.5;
    }
</style>
