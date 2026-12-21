import { consumeInstallIntent } from "./updatePolicy"
import { get } from "svelte/store"
import { Main } from "../../types/IPC/Main"
import type { Projects } from "../../types/Projects"
import type { Shows } from "../../types/Show"
import { stopAllChannelRecordings } from "../audio/audioChannelRecorder"
import { customActionActivation } from "../components/actions/actions"
import { stopMediaRecorder } from "../components/drawer/live/recorder"
import { stopAllInteractions } from "../components/drawer/pages/interactions"
import { clone, keysToID, removeDeleted } from "../components/helpers/array"
import { updateSyncedOutputs } from "../components/helpers/output"
import { sendMain } from "../IPC/main"
import {
    actionTags,
    actions,
    activePopup,
    activeProject,
    activeScenes,
    alertMessage,
    alertUpdates,
    audioChannelsData,
    audioEffectPresets,
    audioEffects,
    audioFolders,
    audioPlaylists,
    audioRouting,
    audioStreams,
    autoOutput,
    autosave,
    calendarAddShow,
    calendars,
    categories,
    customFonts,
    customMetadata,
    customizedIcons,
    deletedDefaults,
    deletedShows,
    disabledServers,
    drawSettings,
    drawer,
    drawerTabsData,
    effects,
    effectsLibrary,
    emitters,
    errorHasOccurred,
    events,
    folders,
    formatNewShow,
    fullColors,
    globalRegexes,
    globalTags,
    groupNumbers,
    groups,
    interactions,
    labelsDisabled,
    language,
    lockedOverlays,
    maxConnections,
    media,
    mediaFolders,
    mediaOptions,
    mediaTags,
    metronome,
    obsData,
    openedFolders,
    outLocked,
    outputs,
    overlayCategories,
    overlays,
    playerTags,
    playerVideos,
    ports,
    profiles,
    projectTemplates,
    projects,
    redoHistory,
    renamedShows,
    resized,
    saved,
    scenes,
    scriptureSettings,
    scriptures,
    scripturesCache,
    serverData,
    shows,
    showsCache,
    slidesOptions,
    sorted,
    special,
    splitLines,
    stageShows,
    statusIndicator,
    styles,
    syncedOutputs,
    templateCategories,
    templates,
    textCache,
    theme,
    themes,
    timeFormat,
    timecode,
    timeline,
    timerTags,
    timers,
    transitionData,
    undoHistory,
    usageLog,
    variableTags,
    variables,
    videoMarkers
} from "../stores"
import type { SaveActions, SaveData, SaveList, SaveListSettings, SaveListSyncedSettings } from "./../../types/Save"
import { newToast, setStatus, startAutosave } from "./common"
import { autoDisableRemoteController, stopRemoteController } from "./remoteController"

export function save(closeWhenFinished = false, customTriggers: SaveActions = {}) {
    updateSyncedOutputs()
    startAutosave() // reset auto save timer

    // don't save again while saving
    if (get(statusIndicator) === "saving") return

    console.info("SAVING...")
    if ((!customTriggers.autosave || !get(saved)) && !customTriggers.backup) {
        setStatus("saving")
        customActionActivation("save")
    }

    if (closeWhenFinished) {
        alertMessage.set("actions.closing")
        activePopup.set("alert")
    }

    // reset auto backup timer
    if (customTriggers.backup) {
        special.update((s) => {
            // subtract one hour from time to keep it relatively the same with each backup
            s.autoBackupPrevious = Date.now() - 3600000
            return s
        })
    }

    // strip runtime state that should not save
    const sanitizedOutputs = clone(get(outputs))
    Object.values(sanitizedOutputs).forEach((out: any) => {
        if (out.webrtcData) out.webrtcData.streaming = false
        if (out.rtmpData) out.rtmpData.streaming = false
    })

    const settings: { [key in SaveListSettings]: any } = {
        initialized: true,
        activeProject: get(activeProject),
        alertUpdates: get(alertUpdates),
        audioFolders: get(audioFolders),
        autoOutput: get(autoOutput),
        maxConnections: get(maxConnections),
        ports: get(ports),
        disabledServers: get(disabledServers),
        serverData: get(serverData),
        autosave: get(autosave),
        timeFormat: get(timeFormat),
        // events: get(events),
        lockedOverlays: get(lockedOverlays),
        activeScenes: get(activeScenes),
        drawer: get(drawer),
        drawerTabsData: get(drawerTabsData),
        groupNumbers: get(groupNumbers),
        fullColors: get(fullColors),
        formatNewShow: get(formatNewShow),
        labelsDisabled: get(labelsDisabled),
        language: get(language),
        customFonts: get(customFonts),
        mediaFolders: get(mediaFolders),
        mediaOptions: get(mediaOptions),
        openedFolders: get(openedFolders),
        outLocked: get(outLocked),
        outputs: sanitizedOutputs,
        sorted: get(sorted),
        resized: get(resized),
        slidesOptions: get(slidesOptions),
        splitLines: get(splitLines),
        // templates: get(templates),
        theme: get(theme),
        transitionData: get(transitionData),
        // themes: get(themes),
        audioRouting: get(audioRouting),
        audioChannelsData: get(audioChannelsData),
        calendarAddShow: get(calendarAddShow),
        metronome: get(metronome),
        audioEffects: get(audioEffects),
        audioEffectPresets: get(audioEffectPresets),
        effectsLibrary: get(effectsLibrary),
        special: get(special),
        timeline: get(timeline),
        timecode: get(timecode),
        obsData: get(obsData)
    }

    const syncedSettings: { [key: string]: any } = {}
    Object.entries(getSyncedSettings()).forEach(([key, store]) => {
        syncedSettings[key] = get(store)
    })

    const allSavedData: SaveData = {
        // SETTINGS
        SETTINGS: settings,
        SYNCED_SETTINGS: syncedSettings,
        // SHOWS
        SHOWS: get(shows),
        STAGE: get(stageShows),
        // STORES
        PROJECTS: { projects: get(projects), folders: get(folders), projectTemplates: get(projectTemplates) },
        OVERLAYS: get(overlays),
        TEMPLATES: get(templates),
        EVENTS: get(events),
        MEDIA: get(media),
        THEMES: get(themes),
        // CACHES SAVED TO MULTIPLE FILES
        showsCache: get(showsCache),
        scripturesCache: get(scripturesCache),
        deletedShows: get(deletedShows),
        renamedShows: get(renamedShows),
        // CACHES
        CACHE: { text: get(textCache) },
        HISTORY: { undo: get(undoHistory), redo: get(redoHistory) },
        USAGE: get(usageLog),
        // SAVE INFO DATA
        closeWhenFinished,
        customTriggers
    }

    const saveData = clone(allSavedData)

    deletedShows.set([])
    renamedShows.set([])

    if (customTriggers.backup) newToast("settings.backup_started")
    // trigger toast before saving
    setTimeout(() => sendMain(Main.SAVE, saveData))
}

export function getSyncedSettings(): { [key in SaveListSyncedSettings]: any } {
    return {
        categories,
        drawSettings,
        groups,
        overlayCategories,
        scriptures,
        scriptureSettings,
        templateCategories,
        styles,
        profiles,
        timers,
        variables,
        scenes,
        interactions,
        audioStreams,
        audioPlaylists,
        midiIn: actions,
        emitters,
        playerVideos,
        videoMarkers,
        calendars,
        mediaTags,
        playerTags,
        actionTags,
        variableTags,
        timerTags,
        customizedIcons,
        globalTags,
        globalRegexes,
        customMetadata,
        effects,
        deletedDefaults,
        syncedOutputs
    }
}

export async function saveComplete({ closeWhenFinished, customTriggers }: { closeWhenFinished: boolean; customTriggers?: SaveActions }) {
    const alreadySaved = get(saved)
    if (!closeWhenFinished) {
        if ((!customTriggers?.autosave || !alreadySaved) && !customTriggers?.backup) setStatus("saved", 1)

        saved.set(true)
        console.info("SAVED!")
    }

    if (!closeWhenFinished) return

    // closing: show a message while the app shuts down (stopping recordings etc. can take a few seconds)
    alertMessage.set("actions.closing")
    activePopup.set("alert")
    closeApp()
}

export function initializeClosing(skipPopup = false) {
    // don't save automatically if an error has happened in case it breaks something
    if (!skipPopup && (get(special).showClosePopup || get(errorHasOccurred))) activePopup.set("unsaved")
    // "saved" does not count for all minor changes, but should be fine
    else if (get(saved)) saveComplete({ closeWhenFinished: true })
    else save(true)
}

export async function closeApp() {
    try {
        const timeout = <T>(promise: Promise<T>, ms: number): Promise<T | void> => {
            return Promise.race([promise, new Promise<void>((resolve) => setTimeout(resolve, ms))])
        }

        await timeout(stopAllInteractions(), 500)
        await timeout(stopRemoteController(), 500)
        autoDisableRemoteController()

        await timeout(stopMediaRecorder(), 3000)
        await timeout(stopAllChannelRecordings(), 3000)
    } catch (e) {
        console.error("Could not stop interactions before closing!", e)
    }

    // the restart button of the update popup armed an install: the same close request carries it
    sendMain(consumeInstallIntent() ? Main.CLOSE_AND_INSTALL : Main.CLOSE)
}

// GET SAVED STATE

export function unsavedUpdater() {
    const cachedValues: { [key: string]: string } = {}
    const s = { ...saveList, folders, projects, showsCache, stageShows, deletedShows, renamedShows }

    let initialized = false
    Object.keys(s).forEach((id) => {
        if (!s[id]) return

        s[id].subscribe((a: any) => {
            if (customSavedListener[id] && a) {
                a = customSavedListener[id](clone(a))
                let stringObj
                try {
                    stringObj = JSON.stringify(a)
                } catch {
                    return
                }
                if (cachedValues[id] === stringObj) return

                cachedValues[id] = stringObj
            }

            if (!initialized) return

            saved.set(false)
            if (id === "deletedShows" || id === "renamedShows") {
                setTimeout(() => saved.set(false))
            }
        })

        // set cached custom listener on load
        let store = get(s[id])
        if (customSavedListener[id] && store) {
            store = customSavedListener[id](clone(store))
            try {
                cachedValues[id] = JSON.stringify(store)
            } catch (e) {
                console.debug("Could not cache custom listener value for:", id, e)
            }
        }
    })

    initialized = true
}

const customSavedListener = {
    showsCache: (data: Shows) => {
        if (!data) return data
        Object.keys(data).forEach((id) => {
            if (!data[id]?.slides) return

            delete (data[id] as any).timestamps
            delete (data[id] as any).settings

            Object.values(data[id].slides).forEach((slide) => {
                if (!slide) return
                delete slide.id
            })
        })

        return data
    },
    projects: (data: Projects) => {
        if (!data) return data
        removeDeleted(keysToID(data)).forEach((a) => {
            data[a.id].shows?.map((show) => {
                delete show.layout
            })
        })

        return data
    }
}

const saveList: { [key in SaveList]: any } = {
    initialized: null,
    activeProject: null,
    alertUpdates,
    audioFolders,
    autoOutput,
    categories,
    autosave,
    timeFormat,
    maxConnections,
    ports,
    disabledServers,
    serverData,
    events,
    lockedOverlays: null,
    activeScenes: null,
    drawer: null,
    drawerTabsData: null,
    drawSettings,
    groupNumbers,
    fullColors,
    formatNewShow,
    groups,
    labelsDisabled,
    language,
    customFonts: null,
    mediaFolders,
    mediaOptions,
    openedFolders: null,
    outLocked: null,
    outputs: null,
    sorted: null,
    styles,
    profiles,
    overlayCategories,
    overlays,
    playerVideos,
    resized: null,
    scriptures,
    scriptureSettings,
    slidesOptions,
    splitLines,
    templateCategories,
    templates,
    scenes,
    timers,
    variables,
    interactions,
    audioStreams,
    audioPlaylists,
    theme,
    themes,
    transitionData,
    audioChannelsData,
    midiIn: actions,
    emitters,
    videoMarkers,
    calendars: null,
    mediaTags,
    playerTags,
    actionTags,
    variableTags,
    timerTags,
    customizedIcons,
    calendarAddShow: null,
    metronome: null,
    audioEffects: null,
    audioEffectPresets: null,
    effectsLibrary: null,
    special,
    timeline: null,
    timecode: null,
    globalTags,
    globalRegexes: null,
    customMetadata: null,
    obsData: null,
    effects,
    audioRouting,
    deletedDefaults: null,
    syncedOutputs
}
