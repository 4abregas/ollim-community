<script lang="ts">
    import { activePopup, dictionary, special, timecode } from "../../../stores"
    import { translateText } from "../../../utils/language"
    import T from "../../helpers/T.svelte"
    import Title from "../../input/Title.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import MaterialTextInput from "../../inputs/MaterialTextInput.svelte"

    // 장치: the entrance to the device settings that used to be scattered (NDI group in the media drawer, timecode in the timeline)

    function updateSpecial(key: string, value: any) {
        special.update((a) => {
            if (!value) delete a[key]
            else a[key] = value
            return a
        })
    }

    // summary of the timecode popup (type · mode · frame rate when it applies)
    $: type = $timecode.type || "send"
    $: mode = $timecode.mode || "LTC"
    $: framerate = $timecode.framerate || 25
    $: summary = [translateText(type === "send" ? "settings.devices_timecode_send" : "settings.devices_timecode_receive", $dictionary), mode, ...(type === "send" || mode === "LTC" ? [`${translateText("settings.frame_rate", $dictionary)} ${framerate}`] : [])].join(" · ")
</script>

<Title label="controls.video_input" icon="camera" />
<p class="desc"><T id="settings.devices_video_input_desc" /></p>

<MaterialTextInput label="settings.devices_ndi_group" title="settings.comma_seperated" value={$special?.ndiInputGroups || ""} placeholder="public" on:change={(e) => updateSpecial("ndiInputGroups", e.detail)} />
<p class="hint"><T id="settings.devices_ndi_group_desc" /></p>

<div class="info"><T id="settings.devices_auto_info" /></div>

<Title label="popup.timecode" icon="timeline" />
<p class="desc"><T id="settings.devices_timecode_desc" /></p>

<div class="row">
    <div class="text">
        <span class="name"><T id="popup.timecode" /></span>
        <span class="current"><T id="settings.devices_timecode_current" />: {summary}</span>
    </div>
    <MaterialButton variant="outlined" on:click={() => activePopup.set("timecode")}>
        <T id="settings.devices_timecode_open" />
    </MaterialButton>
</div>

<style>
    .desc {
        margin: -6px 0 10px;
        font-size: 0.85em;
        opacity: 0.6;
    }
    .hint {
        margin: 2px 0 10px;
        padding: 0 4px;
        font-size: 0.8em;
        opacity: 0.55;
    }
    .info {
        margin: 6px 0 10px;
        padding: 10px 12px;
        font-size: 0.85em;
        opacity: 0.8;
        background-color: var(--primary-darker);
        border: 1px solid var(--primary-lighter);
        border-radius: 6px;
    }

    .row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 12px;
        background-color: var(--primary-darker);
        border: 1px solid var(--primary-lighter);
        border-radius: 6px;
    }
    .text {
        display: flex;
        flex-direction: column;
        gap: 2px;
    }
    .current {
        font-size: 0.8em;
        opacity: 0.6;
    }
</style>
