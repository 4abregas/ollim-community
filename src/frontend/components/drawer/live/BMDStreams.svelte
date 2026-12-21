<script lang="ts">
    import { createEventDispatcher, onDestroy } from "svelte"
    import { uid } from "uid"
    import { BLACKMAGIC } from "../../../../types/Channels"
    import { destroy, receive, send } from "../../../utils/request"
    import T from "../../helpers/T.svelte"
    import Center from "../../system/Center.svelte"
    import BmdStream from "./BMDStream.svelte"

    // compact: the 영상 입력 tab shows the empty state and the refresh button itself
    export let compact = false
    export let count = 0
    export let loading = false

    let sources: any[] = []
    $: count = sources.length

    const receiveBMD: any = {
        GET_DEVICES: (msg) => {
            loading = false
            if (!msg) return

            const list = JSON.parse(msg).map((a) => ({ id: a.deviceHandle, name: a.displayName || a.modelName, data: { displayModes: a.inputDisplayModes } }))
            if (JSON.stringify(list) !== JSON.stringify(sources)) sources = list
        }
    }

    // one listener per list: the drawer list and the 영상 입력 tab can be open together
    const listenerId = "GET_DEVICES_RECEIVER_" + uid()
    receive(BLACKMAGIC, receiveBMD, listenerId)
    send(BLACKMAGIC, ["GET_DEVICES"])
    onDestroy(() => destroy(BLACKMAGIC, listenerId))
    export function refresh() {
        send(BLACKMAGIC, ["GET_DEVICES"])
    }

    let dispatch = createEventDispatcher()
    function click(event: any, screen: any) {
        dispatch("click", { event, screen })
    }
</script>

{#if sources.length}
    {#each sources as screen (screen.id)}
        <BmdStream
            {screen}
            on:click={(e) => click(e.detail || e, screen)}
        />
    {/each}
{:else if !compact}
    <Center faded>
        <T id="empty.general" />
    </Center>
{/if}
