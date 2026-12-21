<script lang="ts">
    import { OUTPUT } from "../../../../types/Channels"
    import { playerVideos } from "../../../stores"
    import { send } from "../../../utils/request"
    import Icon from "../../helpers/Icon.svelte"
    import { getAllNormalOutputs } from "../../helpers/output"
    import T from "../../helpers/T.svelte"
    import Button from "../../inputs/Button.svelte"

    $: isPlayingYoutube = getAllNormalOutputs().find((output) => {
        const bg = output.out?.background
        return bg?.type === "player" && $playerVideos[bg?.id || ""]?.type === "youtube"
    })
</script>

{#if isPlayingYoutube}
    <div class="scroll">
        <T id="error.video_unavailable" />
    </div>

    <Button on:click={() => send(OUTPUT, ["CLOSE_AD"])} center dark>
        <Icon id="close" right />
        <T id="inputs.close_ad" />
    </Button>
{/if}

<style>
    .scroll {
        display: flex;
        flex-direction: column;
        flex: 1;
        overflow-y: auto;
        overflow-x: hidden;

        padding: 10px;
    }
</style>
