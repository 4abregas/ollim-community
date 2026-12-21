<script lang="ts">
    // 메시지 (audience) or 스테이지 메시지: a solid band, readable on any background. Sized for the 1080p design space inside Zoomed.
    export let text = ""
    export let position: "bottom" | "top" = "bottom"
    export let color = "var(--content-accent-strong, #b85f0e)"
</script>

{#if text}
    <div class="banner {position}" style="background-color: {color};">
        <p>{text}</p>
    </div>
{/if}

<style>
    .banner {
        position: absolute;
        left: 0;
        right: 0;
        z-index: 5;
        padding: 18px 60px;
        box-sizing: border-box;
        text-align: center;
        color: #fff;
        pointer-events: none;
    }
    .banner.bottom {
        bottom: 0;
    }
    .banner.top {
        top: 0;
    }
    p {
        margin: 0;
        font-size: 56px;
        line-height: 1.25;
        font-weight: bold;
        white-space: pre-wrap;
        word-break: keep-all;
        /* at most two lines */
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        overflow: hidden;
        text-overflow: ellipsis;
    }
</style>
