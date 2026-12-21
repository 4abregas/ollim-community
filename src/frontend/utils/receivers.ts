import { get } from "svelte/store"
import { CONTROLLER, NDI, OMT, OUTPUT, OUTPUT_STREAM, REMOTE, STAGE } from "../../types/Channels"
import type { ClientMessage } from "../../types/Socket"
import { AudioMicrophone } from "../audio/audioMicrophone"
import { MIN_DB } from "../audio/dBUtils"
import { runAction } from "../components/actions/actions"
import { handleRecorderFrame } from "../components/drawer/live/recorder"
import { getDynamicValue } from "../components/edit/scripts/itemHelpers"
import { clone } from "../components/helpers/array"
import { receiveMainGlobal } from "../IPC/main"
import {
    actions,
    activePopup,
    activeProject,
    activeShow,
    activeTimers,
    audienceMessage,
    stageMessage,
    outLocked,
    alertMessage,
    allOutputs,
    audioChannelsData,
    audioData,
    cachedDynamicValues,
    categories,
    closeAd,
    colorbars,
    customMetadata,
    draw,
    drawSettings,
    drawTool,
    dynamicValueData,
    effects,
    events,
    focusMode,
    globalRegexes,
    groups,
    livePrepare,
    media,
    metronome,
    metronomeTimer,
    ndiData,
    omtData,
    outputDisplay,
    outputs,
    outputSlideCache,
    outputState,
    overlays,
    playerVideos,
    playingAudioPaths,
    playingVideoState,
    popupData,
    previewBuffers,
    projects,
    shows,
    showsCache,
    slideTimelineSpeedMultiplier,
    special,
    stageShows,
    styles,
    syncedOutputs,
    templates,
    timeFormat,
    timers,
    transitionData,
    variables,
    visualizerData,
    websiteAction
} from "../stores"
import { hideDisplay, newToast } from "./common"
import { setLanguage } from "./language"
import { sendInitialOutputData } from "./listeners"
import { receive, send } from "./request"
import { save } from "./save"
import { client } from "./sendData"
import { previewShortcuts } from "./shortcuts"
import { restartOutputs } from "./updateSettings"

let mainReceiversInitialized = false
export function setupMainReceivers() {
    if (mainReceiversInitialized) return
    mainReceiversInitialized = true

    receiveMainGlobal()

    receive(OUTPUT, receiveOUTPUTasMAIN)
    receive(NDI, receiveNDI)
    receive(OMT, receiveOMT)
}

let remoteReceiversInitialized = false
export function remoteListen() {
    if (remoteReceiversInitialized) return
    remoteReceiversInitialized = true

    // FROM CLIENT (EXPRESS SERVERS)
    window.api.receive(REMOTE, (msg: ClientMessage) => client(REMOTE, msg))
    window.api.receive(STAGE, (msg: ClientMessage) => client(STAGE, msg))
    window.api.receive(CONTROLLER, (msg: ClientMessage) => client(CONTROLLER, msg))
    window.api.receive(OUTPUT_STREAM, (msg: ClientMessage) => client(OUTPUT_STREAM, msg))
}

// OUTPUT

const receiveOUTPUTasMAIN: any = {
    BUFFER: ({ id, time, buffer, size }) => {
        // this will infinitely increace if this is not in place
        const timeSinceSent = Date.now() - time
        if (timeSinceSent > 100) return // skip frames if overloaded

        previewBuffers.update((a) => {
            a[id] = { buffer, size }
            return a
        })
    },
    RECORDER_FRAME: ({ id, buffer, size }: { id: string; buffer: ArrayBuffer | Uint8Array; size: { width: number; height: number } }) => {
        handleRecorderFrame(id, buffer, size)
    },
    OUTPUTS: (a: any) => outputs.set(a),
    RESTART: ({ id }) => restartOutputs(id),
    // DISPLAY: (a: any) => outputDisplay.set(a.enabled),
    OUTPUT_STATE: (newStates: { id: string; active: boolean | "invisible" }[]) => {
        outputState.update((a) => {
            newStates.forEach((newState) => {
                const stateIndex = a.findIndex((state) => state.id === newState.id)
                if (stateIndex < 0) a.push(newState)
                else a[stateIndex] = newState
            })

            // only enabled ones & not invisible
            a = a.filter((state) => get(outputs)[state.id]?.enabled && !get(outputs)[state.id]?.invisible)

            const getVisibleState = [...new Set(a.filter((state) => typeof state.active === "boolean").map((state) => state.active) as boolean[])]
            if (getVisibleState.length === 1) outputDisplay.set(getVisibleState[0])

            return a
        })
    },
    ACTION_MAIN: (a: { id: string }) => runAction(get(actions)[a.id], { source: "remote" }),
    MOVE: (data) => {
        outputs.update((a) => {
            if (!a[data.id] || a[data.id].boundsLocked) return a

            a[data.id].bounds = data.bounds
            if (data.screen) a[data.id].screen = data.screen
            return a
        })
    },
    UPDATE_OUTPUTS_DATA: ({ key, value, id, autoSave }) => {
        outputs.update((a) => {
            const ids = id ? [id] : Object.keys(get(outputs))
            ids.forEach((outputId) => {
                if (a[outputId]) a[outputId][key] = value
            })
            return a
        })
        if (autoSave) save()
    },
    REQUEST_DATA_MAIN: () => sendInitialOutputData(),
    MAIN_LOG: (msg: any) => console.info(msg),
    ALERT_MAIN: (data: string) => {
        if (!data) return

        alertMessage.set(data)
        activePopup.set("alert")
    },
    MAIN_SHORTCUT: (data: { key: string }) => {
        // output lock keeps the content, but Esc in the output window must still hide the window (way back to the operator window)
        if (data.key === "Escape" && get(outLocked)) return hideDisplay()

        if (previewShortcuts[data.key]) {
            previewShortcuts[data.key]({ ...data, preventDefault: () => "" })
        }
    },
    MAIN_SHOWS_DATA: () => send(OUTPUT, ["SHOWS_DATA"], get(shows)),

    MAIN_REQUEST_DYNAMIC_VALUE: (data: { dynamicId: string }) => {
        if (!data?.dynamicId) return
        send(OUTPUT, ["REQUEST_DYNAMIC_VALUE"], { dynamicId: data.dynamicId, value: getDynamicValue(data.dynamicId) })
    },
    MAIN_REQUEST_VOLUME: (data: { deviceId: string }) => {
        if (!data?.deviceId) return
        const chData = (get(audioChannelsData) || {})[data.deviceId]
        const value = Math.round(chData?.dB ?? MIN_DB)
        send(OUTPUT, ["REQUEST_VOLUME"], { deviceId: data.deviceId, value })
    }
}

let previousOutputs = ""
export const receiveOUTPUTasOUTPUT: any = {
    OUTPUTS: (a: any) => {
        // output.ts - only current output data is sent
        const id = Object.keys(a)[0]
        if (!id) {
            outputs.set(a)
            return
        }

        const active: boolean = a[id].active
        delete a[id].active

        // only update if there are any changes in this output
        const newOutputs = JSON.stringify(a)
        if (previousOutputs === newOutputs) return

        a[id].active = active
        outputs.set(a)
        previousOutputs = newOutputs
    },
    ALL_OUTPUTS: (a: any) => {
        // used for stage mirror data (hacky fix)
        allOutputs.set(a)
    },
    // only received by stage screen outputs
    BUFFER: ({ id, time, buffer, size }) => {
        const timeSinceSent = Date.now() - time
        if (timeSinceSent > 100) return // skip frames if overloaded

        // WIP only receive the "output capture" from this outputs "stageOutput id"
        // let outputId = Object.keys(get(outputs))[0]
        // if (id !== outputId) return

        previewBuffers.update((a) => {
            a[id] = { buffer, size }
            return a
        })
    },
    CLOSE_AD: () => closeAd.set(true),
    LANGUAGE: (a: any) => setLanguage(a),
    STYLES: (a: any) => styles.set(a),
    // BACKGROUND: (a: any) => outBackground.set(a),
    TRANSITION: (a: any) => transitionData.set(a),
    // SLIDE: (a: any) => outSlide.set(a),
    // OVERLAYS: (a: any) => outOverlays.set(a),
    // OVERLAY: (a: any) => overlays.set(a),
    // COLOR: (a: any) => backgroundColor.set(a),
    // SCREEN: (a: any) => screen.set(a),
    SHOWS: (a: any) => showsCache.set(a),
    CATEGORIES: (a: any) => categories.set(a),

    TEMPLATES: (a: any) => templates.set(a),
    OVERLAYS: (a: any) => overlays.set(clone(a)),
    EVENTS: (a: any) => events.set(a),
    GROUPS: (a: any) => groups.set(a),

    DRAW: (a: any) => draw.set(a.data),
    DRAW_TOOL: (a: any) => drawTool.set(a.data),
    DRAW_SETTINGS: (a: any) => drawSettings.set(a),
    VISUALIZER_DATA: (a: any) => visualizerData.set(a),
    MEDIA: (a: any) => media.set(a),
    OUT_SLIDE_CACHE: (a: any) => outputSlideCache.set(a),
    CUSTOM_METADATA: (a: any) => customMetadata.set(a),
    EFFECTS: (a: any) => effects.set(clone(a)),
    TIMERS: (a: any) => timers.set(clone(a)),
    VARIABLES: (a: any) => variables.set(clone(a)),
    TIME_FORMAT: (a: any) => timeFormat.set(a),
    GLOBAL_REGEXES: (a: any) => globalRegexes.set(a),
    SYNCED_OUTPUTS: (a: any) => syncedOutputs.set(a),
    SPECIAL: (a: any) => special.set(clone(a)),
    SLIDE_TIMELINE_SPEED_MULTIPLIER: (a: any) => slideTimelineSpeedMultiplier.set(a),
    ACTIVE_TIMERS: (a: any) => activeTimers.set(a),
    AUDIENCE_MESSAGE: (a: any) => audienceMessage.set(a),
    STAGE_MESSAGE: (a: any) => stageMessage.set(a || ""),
    // POSITION: (a: any) => outputPosition.set(a),
    PLAYER_VIDEOS: (a: any) => playerVideos.set(a),
    STAGE: (a: any) => stageShows.set(a),

    // for dynamic values
    PROJECTS: (a: any) => projects.set(a),
    ACTIVE_PROJECT: (a: any) => activeProject.set(a),
    SHOWS_DATA: (a: any) => shows.set(a),

    // AUDIO_CHANNELS_DATA: (a: any) => audioChannelsData.set(a),

    PLAYING_VIDEO_STATE: (a: any) => playingVideoState.set(a),
    WEBSITE_ACTION: (a: any) => websiteAction.set(a),

    METRONOME: (a: any) => metronome.set(a),
    METRONOME_TIMER: (a: any) => metronomeTimer.set(a),

    // dynamic values
    PLAYING_AUDIO: (a: any) => playingAudioPaths.set(a),
    AUDIO_DATA: (a: any) => audioData.set(a),
    DYNAMIC_VALUE_DATA: (a: any) => dynamicValueData.set(a),
    REQUEST_DYNAMIC_VALUE: (data: { dynamicId: string; value: string }) => {
        cachedDynamicValues.update((a) => {
            a[data.dynamicId] = data.value
            return a
        })
    },
    REQUEST_VOLUME: (data: { deviceId: string; value: number }) => {
        AudioMicrophone.volumes[data.deviceId] = data.value
    },

    COLORBARS: (a: any) => colorbars.set(a),
    LIVE_PREPARE: (a: any) => livePrepare.set(a)
}

// NDI

const receiveNDI: any = {
    SEND_DATA: (msg) => {
        if (!msg?.id) return

        ndiData.update((a) => {
            a[msg.id] = msg

            return a
        })
    }
}

// OMT

const receiveOMT: any = {
    SEND_DATA: (msg) => {
        if (!msg?.id) return

        omtData.update((a) => {
            a[msg.id] = msg

            return a
        })
    }
}
