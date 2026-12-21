<script lang="ts">
    import { createEventDispatcher } from "svelte"
    import { clearAudio } from "../../../audio/audioFading"
    import { activeTimers, audienceMessage, dictionary, isFadingOut, isTimelinePlaying, labelsDisabled, media, outLocked, outputCache, outputs, overlayTimers, playingAudio, playingMetronome, styles, timelineRecordingAction } from "../../../stores"
    import { translateText } from "../../../utils/language"
    import { presentationControllersKeysDisabled } from "../../../utils/shortcuts"
    import Icon from "../../helpers/Icon.svelte"
    import { getMediaLayerType } from "../../helpers/media"
    import { getActiveOutputs, getOutputContent, isOutCleared } from "../../helpers/output"
    import T from "../../helpers/T.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import { hideMessage } from "../messages"
    import { clearAll, clearBackground, clearOverlays, clearScene, clearSlide, clearTimers, clearVideoInput, restoreOutput } from "../clear"
    import { clearAnnouncement } from "../../helpers/announcements"
    import { getAnnouncementHolderIds, getAnnouncementTargetIds } from "../../helpers/announcementTargets"

    export let autoChange: any
    export let activeClear: any

    $: audioCleared = !Object.keys($playingAudio).length && !$playingMetronome
    $: audioClearedWithoutMics = !Object.values($playingAudio).filter((a) => !a.isMic).length && !$playingMetronome
    $: messageCleared = !$audienceMessage
    // content only: the restore cache and 복원 button ignore the message
    $: allCleared = isOutCleared(null, $outputs) && audioClearedWithoutMics
    $: if (allCleared) autoChange = true

    let enableRestore = false
    let restoreTimeout: NodeJS.Timeout | null = null
    $: if ($outputCache) {
        enableRestore = false
        if (restoreTimeout) clearTimeout(restoreTimeout)
        restoreTimeout = setTimeout(() => (enableRestore = true), 1000)
    }
    $: if (!allCleared) {
        enableRestore = false
        outputCache.set(null)
    }

    // ACTIONS

    const clearActions = {
        background: () => clearBackground(),
        slide: () => clearSlide(),
        overlays: () => clearOverlays(),
        audio: () => clearAudio("", { clearPlaylist: true, clearMicrophones: true, commonClear: true }),
        nextTimer: () => clearTimers(),
        scene: () => clearScene(),
        message: () => hideMessage(),
        announcement: () => clearAnnouncement(),
        videoInput: () => clearVideoInput()
    }

    function clear(key: string) {
        if ($outLocked || !clearActions[key]) return
        autoChange = true

        clearActions[key]()

        if (key === "message" || key === "announcement" || key === "videoInput") return // no timeline action for these layers
        if (key === "nextTimer") key = "next_timer"
        timelineRecordingAction.set({ id: "clear_" + key })
    }

    let dispatch = createEventDispatcher()
    function openPreview(key: string) {
        if (activeClear === key) {
            autoChange = true
            return
        }

        autoChange = false
        dispatch("update", key)
    }

    $: outputContent = getOutputContent("", $outputs)

    $: backgroundCleared = isOutCleared("background", $outputs)
    $: outputId = getActiveOutputs($outputs, true, true, true)[0] || ""
    $: output = $outputs[outputId] || {}
    $: outputStyle = $styles[output.style || ""] || {}
    $: canDisplayStyleBG = !outputStyle.clearStyleBackgroundOnText || (!output.out?.slide && !output.out?.background)
    $: styleBackground = backgroundCleared && !$outLocked && outputStyle.backgroundImage && canDisplayStyleBG
    $: outBackground = output.out?.background || {}
    $: backgroundData = $media[outBackground.path || ""] || {}

    $: isScripture = outputContent?.id === "temp"
    $: isMetronome = $playingMetronome && !Object.keys($playingAudio).length
    $: isTimer = !output.out?.transition && !Object.values($overlayTimers).find((a) => a.outputId === outputId) && Object.keys($activeTimers).length

    $: slideCleared = isOutCleared("slide", $outputs)
    // lit only while an output that really shows 공지 holds an announcement
    $: announcementCleared = !getAnnouncementTargetIds($outputs).some((id) => !!$outputs[id]?.out?.announcement)
    $: anyAnnouncement = getAnnouncementHolderIds($outputs).length > 0
    $: videoInputCleared = isOutCleared("videoInput", $outputs)

    $: effectsCleared = isOutCleared("effects", $outputs, true)
    $: overlayCleared = isOutCleared("overlays", $outputs, true)
    $: lockedOverlay = !overlayCleared && isOutCleared("overlays", $outputs, false)

    $: slideTimerCleared = [isOutCleared("transition", $outputs), !!$overlayTimers, !!$activeTimers][0]

    $: sceneCleared = isOutCleared("scene", $outputs)

    // audio fade out
    let audioIcon = "audio"
    $: if ($isFadingOut) startAudioIcon()
    else audioIcon = isMetronome ? "metronome" : "audio"
    function startAudioIcon() {
        audioIcon = "volume"
        setTimeout(() => {
            if (!$isFadingOut) return
            audioIcon = "volume_down"

            setTimeout(() => {
                if (!$isFadingOut) return
                audioIcon = "volume_off"

                setTimeout(() => {
                    if (!$isFadingOut) return
                    startAudioIcon()
                }, 1000)
            }, 400)
        }, 400)
    }
    // output layers in stacking order (top to bottom)
    $: showSlideButton = getMediaLayerType(outBackground.path || "", backgroundData) !== "foreground" || !slideCleared
    $: layers = [
        {
            id: "audio",
            label: "tabs.audio",
            icon: audioIcon,
            live: !audioCleared,
            disabled: $outLocked || audioCleared,
            openDisabled: audioCleared,
            title: "clear.audio [F4]",
            openTitle: "preview.audio",
            click: () => clear("audio")
        },
        {
            id: "message",
            label: "controls.message",
            icon: "message",
            live: !messageCleared,
            disabled: $outLocked || messageCleared,
            openDisabled: true,
            noOpen: true,
            title: "clear.message",
            click: () => clear("message")
        },
        {
            id: "overlays",
            label: "tabs.overlays",
            icon: "overlays",
            live: !(overlayCleared && effectsCleared),
            style: lockedOverlay ? "opacity: 0.5;cursor: default;" : "",
            disabled: $outLocked || (overlayCleared && effectsCleared),
            openDisabled: overlayCleared,
            title: lockedOverlay ? "" : "clear.overlays [F3]",
            openTitle: "preview.overlays",
            click: () => clear("overlays")
        },
        {
            id: "announcement",
            label: "controls.announcement",
            icon: "announcement",
            green: true,
            live: !announcementCleared,
            disabled: $outLocked || announcementCleared,
            openDisabled: true,
            noOpen: true,
            title: "clear.announcement",
            click: () => clear("announcement")
        },
        {
            id: "slide",
            label: "preview.slide",
            icon: isScripture ? "scripture" : outputContent?.type === "pdf" ? "image" : "slide",
            hidden: !showSlideButton,
            live: !slideCleared,
            disabled: $outLocked || slideCleared,
            openDisabled: slideCleared,
            title: "clear.slide  [F2]",
            openTitle: "preview.slide",
            click: () => clear("slide")
        },
        {
            id: "background",
            label: "tabs.media",
            icon: "image",
            hidden: outputContent?.type === "pdf" || outputContent?.type === "ppt",
            live: !backgroundCleared,
            style: styleBackground ? "opacity: 0.5;cursor: default;" : "",
            disabled: ($outLocked || backgroundCleared) && !styleBackground,
            openDisabled: backgroundCleared,
            title: $outLocked || backgroundCleared ? "" : "clear.background [F1]",
            openTitle: "preview.background",
            click: () => clear("background")
        },
        {
            id: "videoInput",
            label: "controls.video_input",
            icon: "camera",
            live: !videoInputCleared,
            disabled: $outLocked || videoInputCleared,
            openDisabled: true,
            noOpen: true,
            title: "clear.video_input",
            click: () => clear("videoInput")
        },
        {
            id: "nextTimer",
            label: "tabs.timers",
            icon: isTimer ? "timer" : "clock",
            hidden: outputContent?.type === "pdf",
            live: !slideTimerCleared || !!isTimer,
            style: isTimer ? "opacity: 0.9;" : "",
            disabled: $outLocked || (slideTimerCleared && activeClear !== "nextTimer"),
            openDisabled: slideTimerCleared && activeClear !== "nextTimer",
            title: `${isTimer ? "actions.stop_timers" : `clear.${Object.keys($overlayTimers).length ? "timer" : "nextTimer"}`}${presentationControllersKeysDisabled() ? " [F5]" : ""}`,
            openTitle: "preview.nextTimer",
            click: () => (isTimer ? activeTimers.set([]) : clear("nextTimer"))
        }
    ]
</script>

<div class="clear" data-title={translateText("guide_description.output_clear", $dictionary)}>
    {#if !sceneCleared}
        <MaterialButton class="scene" style="padding: 0.3em 0.4em;" disabled={$outLocked} title={$outLocked ? "" : "clear.scene"} on:click={() => clear("scene")} red>
            <Icon id="scene" size={1.1} white />
            {#if !$labelsDisabled}<span class="label"><T id="clear.scene" /></span>{/if}
        </MaterialButton>
    {/if}

    {#if allCleared && $outputCache && $outputCache?.slide?.type !== "ppt"}
        <MaterialButton class="clearAll" style="padding: 0.5em 0.3em;" disabled={$outLocked || !enableRestore} title="preview.restore_output" on:click={restoreOutput}>
            <Icon id="reset" size={1.1} white />
            {#if !$labelsDisabled}<span class="label center"><T id="preview.restore_output" /></span>{/if}
        </MaterialButton>
    {:else}
        <MaterialButton class="clearAll" style="padding: 0.5em 0.3em;" disabled={$outLocked || (allCleared && messageCleared && !anyAnnouncement)} title="clear.all [esc]" on:click={() => clearAll(true)} red>
            {#if $isTimelinePlaying}<span class="faded" data-title={translateText("popup.timeline")}><Icon id="timeline" white /></span>{/if}
            <Icon id="clear" size={1.1} white />
            {#if !$labelsDisabled}<span class="label center"><T id="clear.all" /></span>{/if}
        </MaterialButton>
    {/if}

    <!-- one clear button per output layer, top to bottom in stacking order -->
    {#each layers as layer (layer.id)}
        {#if !layer.hidden}
            <div class="layer" class:live={layer.live} class:green={layer.green}>
                <MaterialButton class="layerClear" style="padding: 0.15em 0.4em;{layer.style || ''}" disabled={layer.disabled} title={layer.title} on:click={layer.click} red={layer.live && !layer.green}>
                    <Icon id={layer.icon} size={1.1} white />
                    {#if !$labelsDisabled}<span class="label"><T id={layer.label} /></span>{/if}
                </MaterialButton>
                {#if !layer.noOpen}
                <MaterialButton class="layerOpen" style="padding: 0 !important;" isActive={activeClear === layer.id} disabled={layer.openDisabled} on:click={() => openPreview(layer.id)} title={layer.openTitle}>
                    <Icon id={activeClear === layer.id ? "expand" : "arrow_right"} size={0.8} white style="opacity: 0.8;" />
                </MaterialButton>
                {/if}
            </div>
        {/if}
    {/each}
</div>

<style>
    .clear {
        display: flex;
        flex-direction: column;
        gap: 2px;
        width: 100%;
        justify-content: space-between;
    }

    .clear :global(button) {
        border-radius: 4px;
    }
    .clear :global(button:disabled) {
        background-color: var(--primary) !important;
    }

    .clear :global(.clearAll) {
        width: 100%;
        flex-direction: row;
        justify-content: center;
        gap: 4px;
        min-height: 30px;
        font-weight: bold;
        border: 1px solid rgb(255 255 255 / 0.15);
    }
    .clear :global(.clearAll:not(:disabled)) {
        background-color: rgb(255 0 0 / 0.38) !important;
    }
    .clear :global(.scene) {
        width: 100%;
    }

    .label {
        font-size: 0.85em;
        line-height: 1.1;
        white-space: nowrap;
        text-align: start;
        flex: 1;
    }
    .label.center {
        text-align: center;
    }

    .faded {
        position: absolute;
        left: 4px;
        opacity: 0.4;
        display: flex;
        align-items: center;
    }

    .layer {
        display: flex;
        /* never shrink below the button content, so the whole column stays visible and the preview row grows with it */
        flex: 1 0 auto;
        min-height: 25px;
        background-color: var(--primary);
        border-radius: 4px;
        overflow: hidden;
    }
    .layer :global(.layerClear) {
        flex: 1;
        min-width: 0;
        gap: 4px;
        border-radius: 4px 0 0 4px;
        justify-content: flex-start;
    }
    .layer :global(.layerOpen) {
        flex: none;
        width: 18px;
        min-height: 0;
        border-radius: 0 4px 4px 0;
        border-left: 1px solid var(--primary-lighter) !important;
    }
    .layer :global(.layerClear:only-child) {
        border-radius: 4px;
    }
    .layer.live :global(.layerClear) {
        border-inline-start: 3px solid var(--status-record) !important;
    }
    /* 공지 is lit green, like its outline in the slide grid */
    .layer.green.live :global(.layerClear) {
        border-inline-start-color: var(--status-live) !important;
        background-color: color-mix(in srgb, var(--status-live) 28%, transparent) !important;
    }
</style>
