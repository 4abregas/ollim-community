<script lang="ts">
    import { createEventDispatcher, onDestroy } from "svelte"
    import { uid } from "uid"
    import { NDI } from "../../../../types/Channels"
    import { special } from "../../../stores"
    import { destroy, receive, send } from "../../../utils/request"
    import T from "../../helpers/T.svelte"
    import Loader from "../../main/Loader.svelte"
    import Center from "../../system/Center.svelte"
    import NDIStream from "./NDIStream.svelte"

    // compact: the 영상 입력 tab shows the empty state and the refresh button itself
    export let compact = false
    export let count = 0
    export let loading = true

    let sources: { name: string; id: string }[] = []
    $: count = sources.length

    const receiveNDI = {
        RECEIVE_LIST: (msg) => {
            loading = false
            if (!msg) return

            const list = JSON.parse(msg).map(({ name, urlAddress }) => ({ name, id: urlAddress }))
            if (JSON.stringify(list) !== JSON.stringify(sources)) sources = list
        }
    }

    $: groups = $special?.ndiInputGroups || ""

    // one listener per list: the drawer list and the 영상 입력 tab can be open together
    const listenerId = "NDI_LIST_" + uid()
    receive(NDI, receiveNDI, listenerId)
    $: send(NDI, ["RECEIVE_LIST"], { groups })
    // 영상 입력 tab only: no answer (e.g. NDI not available) must not leave the loader spinning
    const loadTimeout = compact ? setTimeout(() => (loading = false), 8000) : null
    onDestroy(() => {
        if (loadTimeout) clearTimeout(loadTimeout)
        destroy(NDI, listenerId)
    })
    export function refresh() {
        send(NDI, ["RECEIVE_LIST"], { groups })
    }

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
        <NDIStream
            {screen}
            on:click={(e) => click(e.detail || e, screen)}
        />
    {/each}
{:else if !compact}
    <Center faded>
        <T id="empty.general" />
    </Center>
{/if}
