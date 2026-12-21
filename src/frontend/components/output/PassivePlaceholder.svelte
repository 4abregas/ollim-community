<script lang="ts">
    import Icon from "../helpers/Icon.svelte"

    // stands in for a live camera / screen capture inside a multiview tile (the device is opened by the real output only)
    export let icon = "camera"
</script>

<div class="placeholder {$$props.class || ''}" style={$$props.style || ""}>
    <Icon id={icon} size={2.5} white />
</div>

<style>
    .placeholder {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
        background-color: #1c1c1c;
        opacity: 0.8;
    }
</style>
