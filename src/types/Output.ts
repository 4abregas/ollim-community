import type { Cropping, Resolution } from "./Settings"
import type { OutBackground, OutScene, OutSlide, OutTransition } from "./Show"

export interface Outputs {
    [key: string]: Output
}

export interface Output {
    id?: string
    hideFromPreview?: boolean
    stageOutput?: string
    /** a multiview screen (모아 보기): shows live mirrors of the listed outputs instead of its own content; see helpers/outputKinds.ts */
    multiview?: MultiviewData
    enabled: boolean
    active: boolean
    name: string
    color: string
    bounds: { x: number; y: number; width: number; height: number }
    boundsLocked?: boolean
    cropping?: Cropping
    blending?: { left: number; right: number; rotate: number; opacity: number; centered: boolean; offset: number }
    screen: string | null
    alwaysOnTop?: boolean
    transparent?: boolean
    ndi?: boolean
    ndiData?: any
    omt?: boolean
    omtData?: any
    blackmagic?: boolean
    blackmagicData?: any
    webrtc?: boolean
    webrtcData?: { url?: string; token?: string; streaming?: boolean; startedAt?: number; fps?: string | number; bitrate?: string | number }
    rtmp?: boolean
    rtmpData?: RtmpData
    forcedResolution?: Resolution
    invisible?: boolean
    taskbar?: boolean
    style?: string
    /** which kinds of content this output shows; a missing key means shown (see helpers/outputLayers.ts) */
    showLayers?: ShowLayers
    show?: any
    out?: OutData
}

export interface MultiviewData {
    /** missing = every other output (new ones included); set once the user changes the selection */
    outputs?: string[]
    showNames?: boolean // default true
}

export type ShowLayerKey = "slide" | "media" | "props" | "message" | "announcement" | "videoInput"
export type ShowLayers = { [key in ShowLayerKey]?: boolean }

export interface SyncedOutputs {
    [id: string]: string
}

// RTMP
export interface RtmpDestination {
    id: string
    url: string
    key: string
    enabled: boolean
}
export interface RtmpData {
    streaming?: boolean
    startedAt?: number
    fps?: string | number
    bitrate?: string | number
    rateControl?: "cbr" | "vbr"
    encoder?: string
    destinations?: RtmpDestination[]
    url?: string // deprecated, only used in v1.6.4
    key?: string // deprecated, only used in v1.6.4
}
export type RtmpDestinationState = "idle" | "connecting" | "live" | "reconnecting" | "error"
export interface RtmpStatus {
    /**
     * `restarts`/`lastIssue` persist for the whole stream rather than clearing on recovery: a
     * destination that keeps dropping and reconnecting reads as healthy from `state` alone.
     */
    [destinationId: string]: { state: RtmpDestinationState; error?: string; restarts?: number; lastIssue?: string }
}

export interface OutData {
    refresh?: number
    background?: null | OutBackground
    slide?: null | OutSlide
    /** 공지 layer: a presentation sent to "공지" plays here, independent of `slide` (see helpers/announcements.ts) */
    announcement?: null | OutSlide
    /** 영상 입력 layer: live camera / screen capture below the media layer */
    videoInput?: null | OutBackground
    effects?: string[]
    overlays?: string[]
    transition?: null | OutTransition
    scene?: null | OutScene
}

export interface Animation {
    actions: AnimationAction[]
    repeat?: boolean
    easing?: string
}

export interface AnimationAction {
    type: "change" | "set" | "wait"
    id?: "background" | "text" | "item"
    key?: string
    extension?: string
    value?: number
    duration: number
}
