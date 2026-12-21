<script lang="ts">
    import { createEventDispatcher, onMount } from "svelte"
    import { type CameraData, cameraManager } from "../../../media/cameraManager"
    import { media } from "../../../stores"
    import { sortByName } from "../../helpers/array"
    import { getMediaStyle } from "../../helpers/media"
    import T from "../../helpers/T.svelte"
    import Center from "../../system/Center.svelte"
    import Cam from "./Cam.svelte"

    export let showPlayOnHover = true
    // compact: the 영상 입력 tab shows the empty state and the refresh button itself
    export let compact = false
    export let count = 0
    export let loading = true

    let cams: CameraData[] = []
    $: count = cams.length
    onMount(() => load(false))

    async function load(force: boolean) {
        const cameras = force ? await cameraManager.refreshCamerasList() : await cameraManager.getCamerasList()
        cams = sortByName(cameras)
        loading = false
    }
    export function refresh() {
        return load(true)
    }

    let dispatch = createEventDispatcher()
    function click(event, cam) {
        cameraManager.clearBadCamera(cam.id)
        dispatch("click", { event, cam })
    }

    // get styling
    function getStyle(id: string, _updater: any) {
        const mediaStyle = getMediaStyle($media[id], undefined)
        return `object-fit: ${mediaStyle.fit || "contain"};filter: ${mediaStyle.filter};transform: scale(${mediaStyle.flipped ? "-1" : "1"}, ${mediaStyle.flippedY ? "-1" : "1"});`
    }
</script>

{#if cams.length}
    {#each cams as cam (cam.id)}
        <Cam {cam} on:click={(e) => click(e.detail, cam)} style={getStyle(cam.id, $media)} {showPlayOnHover} />
    {/each}
{:else if !compact}
    <Center faded>
        <T id="empty.general" />
    </Center>
{/if}
