<script lang="ts">
    // 스테이지 메시지: a red band at the top of the stage view (same look as the stage output window)
    import { stageMessage } from "../util/stores"
</script>

{#if $stageMessage}
    <div class="banner">
        <p>{$stageMessage}</p>
    </div>
{/if}

<style>
    .banner {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        z-index: 50;
        padding: 1.2vh 4vw;
        text-align: center;
        color: #fff;
        background-color: #c81e1e;
        pointer-events: none;
    }
    p {
        margin: 0;
        font-size: clamp(20px, 5vw, 56px);
        line-height: 1.25;
        font-weight: bold;
        white-space: pre-wrap;
        word-break: keep-all;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        overflow: hidden;
    }
</style>
