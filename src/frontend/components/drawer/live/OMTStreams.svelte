<script lang="ts">
    import { createEventDispatcher, onDestroy, onMount } from "svelte"
    import { uid } from "uid"
    import { OMT } from "../../../../types/Channels"
    import { destroy, receive, send } from "../../../utils/request"
    import T from "../../helpers/T.svelte"
    import Loader from "../../main/Loader.svelte"
    import Center from "../../system/Center.svelte"
    import OMTStream from "./OMTStream.svelte"

    // compact: the 영상 입력 tab shows the empty state and the refresh button itself
    export let compact = false
    export let count = 0
    export let loading = true

    let sources: { name: string; id: string }[] = []
    $: count = sources.length

    const receiveOMT = {
        RECEIVE_LIST: (msg) => {
            loading = false
            if (!msg) return

            const list = JSON.parse(msg).map(({ name, urlAddress }) => ({ name, id: urlAddress }))
            if (JSON.stringify(list) !== JSON.stringify(sources)) sources = list
        }
    }

    const REFRESH_INTERVAL_MS = 3000
    let refreshInterval: NodeJS.Timeout | null = null

    // one listener per list: the drawer list and the 영상 입력 tab can be open together
    const listenerId = "OMT_LIST_" + uid()
    receive(OMT, receiveOMT, listenerId)
    export function refresh() {
        send(OMT, ["RECEIVE_LIST"], {})
    }
    onMount(() => {
        send(OMT, ["RECEIVE_LIST"], {})
        refreshInterval = setInterval(() => send(OMT, ["RECEIVE_LIST"], {}), REFRESH_INTERVAL_MS)
    })
    // 영상 입력 tab only: no answer (e.g. OMT not available) must not leave the loader spinning
    const loadTimeout = compact ? setTimeout(() => (loading = false), 8000) : null
    onDestroy(() => {
        if (loadTimeout) clearTimeout(loadTimeout)
        if (refreshInterval) clearInterval(refreshInterval)
        destroy(OMT, listenerId)
    })

    let dispatch = createEventDispatcher()
    function click(event: any, screen: { name: string; id: string }) {
        dispatch("click", { event, screen })
    }
</script>

{#if loading}
    {#if !compact}
        <Center>
            <Loader />
        </Center>
    {/if}
{:else if sources.length}
    {#each sources as screen (screen.id)}
        <OMTStream
            {screen}
            on:click={(e) => click(e.detail || e, screen)}
        />
    {/each}
{:else if !compact}
    <Center faded>
        <T id="empty.general" />
    </Center>
{/if}
