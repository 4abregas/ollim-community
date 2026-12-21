<script lang="ts">
    import { getAllContexts, onDestroy, onMount, type SvelteComponent } from "svelte"

    // Mounts a component by hand and removes it with $destroy(). Svelte 3 then runs no outro transitions inside it.
    // A tree removed by an {#if}/{#key} block waits for the outros of every transition inside it, and an update that
    // arrives meanwhile (transition_in on a block that is fading out) cancels such an outro without ever finishing the
    // wait: the old tree then stays mounted below the new one. Use this for trees that are swapped as a whole.
    export let component: typeof SvelteComponent
    export let props: Record<string, any> = {}

    let host: HTMLElement
    let instance: SvelteComponent | null = null
    const context = getAllContexts()

    onMount(() => {
        instance = new component({ target: host, props, context })
    })
    onDestroy(() => {
        instance?.$destroy()
        instance = null
    })

    $: instance?.$set(props)
</script>

<div bind:this={host} style="display: contents"></div>
