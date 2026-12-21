<script lang="ts">
    import { AudioPlayer } from "../../audio/audioPlayer"
    import { AudioPlaylist } from "../../audio/audioPlaylist"
    import { gainToSlider, sliderToGain } from "../../audio/dBUtils"
    import { activePlaylist, audioChannelsData, audioPlaylists, dictionary, media, playingAudio } from "../../stores"
    import { translateText } from "../../utils/language"
    import { getAccess } from "../../utils/profile"
    import AudioMeter from "../drawer/audio/AudioMeter.svelte"
    import Icon from "../helpers/Icon.svelte"
    import T from "../helpers/T.svelte"

    // 소리: only controls the app really has. Each row changes the same stores as the expert screen (the mixer in the audio drawer, the playlist / file volume), so both stay in sync.

    // restricted profiles: "none" = nothing to control, "read" = meters only (same rule as the 소리 tab of the presentation page)
    const audioAccess = getAccess("audio").global
    const canEdit = audioAccess !== "read" && audioAccess !== "none"

    // 1. 메인 소리: the "main" mixer channel (volume and mute). Everything routed to "main" (audio files, microphones, the output window sound) goes through it.
    $: main = $audioChannelsData.main || {}
    $: mainRaw = Number(main.volume ?? 1)
    $: mainGain = mainRaw > 5 ? mainRaw / 100 : mainRaw
    // like the mixer without boosting: the fader ends at unity gain (0.8 of the mixer fader), which is shown as 100%. A stored volume above unity is shown as 100% and left alone until the fader is moved
    const UNITY = 0.8
    $: mainSlider = Math.min(UNITY, gainToSlider(mainGain))
    $: mainPercent = Math.round((mainSlider / UNITY) * 100)
    $: mainMuted = !!main.isMuted
    function setMain(e: Event) {
        const position = Math.min(UNITY, parseFloat((e.target as HTMLInputElement).value))
        // snap to exactly unity at the end of the fader
        const gain = position >= UNITY ? 1 : sliderToGain(position)
        audioChannelsData.update((a) => {
            if (!a.main) a.main = {}
            a.main.volume = gain
            return a
        })
        AudioPlayer.updateVolume()
    }
    function toggleMute() {
        audioChannelsData.update((a) => {
            if (!a.main) a.main = {}
            a.main.isMuted = !a.main.isMuted
            return a
        })
        AudioPlayer.updateVolume()
    }

    // 2. 배경 음악: the audio that is playing (not a microphone): the volume of the playing audio playlist, or of the playing file
    // the audio playlist that is playing comes first, then any other playing music (microphones and short sound effects are skipped)
    $: playingList = Object.entries($playingAudio).filter(([_key, item]) => item && !item.isMic && !!item.path && AudioPlayer.getAudioType(AudioPlayer.getPath(item.path), item.audio?.duration || 0) !== "effect")
    $: playlistKey = AudioPlaylist.getPlayingKey()
    $: musicEntry = playingList.find(([key]) => key === playlistKey && $playingAudio[key]?.paused === false) || playingList.find(([_key, item]) => item.paused === false) || playingList[0]
    $: musicKey = musicEntry?.[0] || ""
    $: musicPath = AudioPlayer.getPath(musicKey)
    $: playlist = musicKey && playlistKey === musicKey ? $audioPlaylists[$activePlaylist?.id || ""] || null : null
    $: musicOn = !!musicEntry && musicEntry[1].paused === false
    // the volume 0 would play at full volume (the player treats it as unset), so the fader starts at 1% like the expert slider
    $: musicVolume = Math.min(1, Math.max(0.01, playlist ? (playlist.volume ?? 1) : ($media[musicPath]?.volume ?? 1)))
    $: musicMeterId = playlist ? "playlists_default" : "drawer_audio"
    function setMusic(e: Event) {
        const value = Math.max(1, Number((e.target as HTMLInputElement).value)) / 100
        if (playlist && $activePlaylist?.id) {
            AudioPlaylist.update($activePlaylist.id, "volume", value)
            return
        }
        media.update((a) => {
            if (!a[musicPath]) a[musicPath] = {} as any
            a[musicPath].volume = value
            return a
        })
        AudioPlayer.updateVolume(musicKey)
    }

    // 3. 마이크: only a microphone that is already open (started in the audio drawer) is shown; no device is opened for the meter
    $: micKey = Object.entries($playingAudio).find(([_key, item]) => item?.isMic)?.[0] || ""
</script>

{#if audioAccess === "none"}
    <p class="empty"><T id="empty.general" /></p>
{:else}
<div class="rows">
    <div class="row">
        <div class="head"><span class="name"><T id="easy.sound_main" /></span><span class="value">{mainMuted ? "" : mainPercent + "%"}</span></div>
        <div class="meter"><AudioMeter channelId="main" /></div>
        <div class="fader">
            <input type="range" min="0" max={UNITY} step="0.004" value={mainSlider} disabled={!canEdit} on:input={setMain} />
            <button class="mute" class:on={mainMuted} disabled={!canEdit} title={translateText(mainMuted ? "actions.unmute" : "actions.mute", $dictionary)} on:click={toggleMute}><Icon id={mainMuted ? "muted" : "volume"} size={1.1} white /></button>
        </div>
    </div>

    <div class="row">
        <div class="head"><span class="name"><T id="easy.sound_music" /></span><span class="value">{musicOn ? Math.round(musicVolume * 100) + "%" : ""}{#if !musicOn}<T id="controls.off" />{/if}</span></div>
        {#if musicOn}
            <div class="meter"><AudioMeter channelId={musicMeterId} /></div>
            <div class="fader"><input type="range" min="1" max="100" step="1" value={Math.round(musicVolume * 100)} disabled={!canEdit} on:input={setMusic} /></div>
        {:else}
            <div class="meter off"></div>
        {/if}
    </div>

    <div class="row">
        <div class="head"><span class="name"><T id="easy.sound_mic" /></span><span class="value"><T id={micKey ? "controls.on" : "easy.sound_mic_off"} /></span></div>
        {#if micKey}
            <div class="meter"><AudioMeter channelId={micKey} /></div>
        {:else}
            <div class="meter off"></div>
        {/if}
    </div>
</div>
{/if}

<style>
    .empty {
        opacity: 0.6;
        text-align: center;
        padding: 16px 0;
    }
    .rows {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }
    .head {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        font-size: 0.95em;
        font-weight: 600;
    }
    .value {
        font-size: 0.85em;
        font-weight: 400;
        opacity: 0.7;
    }
    .meter {
        margin: 6px 0;
    }
    .meter.off {
        height: 8px;
        margin: 8px 0 6px;
        border-radius: 2px;
        background-color: var(--primary-lighter);
    }
    .fader {
        display: flex;
        align-items: center;
        gap: 8px;
    }
    input[type="range"] {
        flex: 1;
        min-width: 0;
        accent-color: var(--secondary);
    }
    .mute {
        flex: none;
        width: 30px;
        height: 28px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 1px solid var(--primary-lighter);
        border-radius: 6px;
        background: transparent;
        cursor: pointer;
    }
    .mute.on {
        background-color: var(--red, #e5484d);
        border-color: var(--red, #e5484d);
    }
</style>
