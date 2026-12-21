<script lang="ts">
    import { fade } from "svelte/transition"
    import { Main } from "../../../types/IPC/Main"
    import { sendMain } from "../../IPC/main"
    import { activePopup, autoOpenedTimeline, openToolsTab, outputs, showNotesActive, shows, showsCache, special, styles, templates } from "../../stores"
    import { translateText } from "../../utils/language"
    import { getAccess } from "../../utils/profile"
    import Icon from "../helpers/Icon.svelte"
    import { allOutputsHasStyleTemplate, getFirstActiveOutput } from "../helpers/output"
    import { setShowSendTo } from "../helpers/announcements"
    import { removeTemplatesFromShow } from "../helpers/show"
    import T from "../helpers/T.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"

    export let showId: string
    export let hideOptions = false

    $: currentShow = $showsCache[showId]
    $: layouts = currentShow?.layouts

    let notes: { text: string; id: string; title: string; icon: string; tab: string } | null = null
    $: if (layouts || currentShow) updateNotes()
    function updateNotes() {
        notes = null

        const metadataValues = Object.values(currentShow.meta || {}).filter((a) => a !== currentShow?.name)
        const metadataText = metadataValues.reduce((v, a) => (v += a), "")
        if (metadataText.length) {
            const divider = "; "
            const text = metadataValues
                .filter((a) => a?.length)
                .join(divider)
                .replaceAll("<br>", " ")
            notes = { text: text, id: "metadata", title: "tools.metadata", icon: "info", tab: "metadata" }
            return
        }
    }

    const openTab = (e: Event, id: string) => {
        if (e.target?.closest("a")) {
            e.preventDefault()
            const url = (e.target as HTMLElement).closest("a")?.getAttribute("href") || ""
            sendMain(Main.URL, url)
            return
        }

        openToolsTab.set(id)
    }

    function mousedown(e) {
        if (!e.target.closest(".showDropdown") && !e.target.closest(".header .right")) showDropdown = false
    }

    let showDropdown = false
    let listScrollY = 0

    function toggleShowLock() {
        const shouldBeLocked = !currentShow?.locked

        showsCache.update((a) => {
            if (!a[showId]) return a
            a[showId].locked = shouldBeLocked

            removeTemplatesFromShow(showId)
            return a
        })
        shows.update((a) => {
            if (shouldBeLocked) a[showId].locked = true
            else delete a[showId].locked
            return a
        })
    }

    // TEMPLATE

    $: referenceType = currentShow?.reference?.type
    $: outputStyleId = getFirstActiveOutput($outputs)?.style || ""
    $: outputStyleTemplate = allOutputsHasStyleTemplate(referenceType === "scripture") ? $styles[outputStyleId]?.[referenceType === "scripture" ? "templateScripture" : "template"] || "" : ""
    $: enableStylePreview = !!(outputStyleTemplate && $special.styleTemplatePreview !== false && $templates[outputStyleTemplate])

    // 보낼 곳: slide layer (default) or 공지 layer
    $: sendToAnnouncement = currentShow?.announcement === true
    // locked presentations and read-only show access cannot change it (it is saved with the show, like the lock; no undo entry, as the lock has none either)
    const showProfile = getAccess("shows")
    $: sendToLocked = !!currentShow?.locked || showProfile.global === "read" || showProfile[currentShow?.category || ""] === "read"

    $: showTemplateId = currentShow?.settings?.template || ""
    $: showTemplateIcon = !!(showTemplateId && $templates[showTemplateId])
    $: enableShowTemplate = showTemplateIcon && (!referenceType || referenceType === "scripture" || open)
</script>

<svelte:window on:mousedown={mousedown} />

<div class="header" class:shadow={listScrollY > 0}>
    <div class="name-notes" data-title={currentShow?.name}>
        <div class="name">
            {#if currentShow?.name}
                {currentShow.name}
            {:else}
                <span style="opacity: 0.5;font-style: italic;"><T id="main.unnamed" /></span>
            {/if}
        </div>

        {#if notes}
            <span class="notes" role="none" data-title={translateText(notes.title)} on:click={(e) => openTab(e, notes?.tab || "")}>
                <Icon id={notes.icon} size={0.8} right white />
                <p>{@html notes.text}</p>
            </span>
        {/if}
    </div>

    <div class="right">
        <!-- 보낼 곳 -->
        {#if currentShow && !currentShow.reference}
            <div class="sendTo" data-title={translateText("show_send.hint")}>
                <span class="sendLabel"><T id="show_send.label" /></span>
                <div class="segment" role="group">
                    <button type="button" disabled={sendToLocked} class:on={!sendToAnnouncement} on:click={() => setShowSendTo(showId, false)}><T id="show_send.slide" /></button>
                    <button type="button" class="announce" disabled={sendToLocked} class:on={sendToAnnouncement} on:click={() => setShowSendTo(showId, true)}><T id="show_send.announcement" /></button>
                </div>
            </div>
        {/if}

        <!-- template icon -->
        {#if enableStylePreview}
            <MaterialButton style="width: 32px;height: 100%;padding: 0.3em 0.5em;" title="formats.template: <b>{$templates[outputStyleTemplate]?.name || ''}</b>" on:click={() => activePopup.set("template_info")}>
                <Icon size={0.8} id="styles" white />
            </MaterialButton>
        {:else if enableShowTemplate}
            <MaterialButton style="width: 32px;height: 100%;padding: 0.3em 0.5em;" class="context #show_template" title="formats.template: <b>{$templates[showTemplateId]?.name || 'info.template'}</b>" on:click={() => activePopup.set("template_info")}>
                <Icon size={0.8} id="templates" white />
            </MaterialButton>
        {/if}

        <!-- zoom icon ? -->
        <!-- <MaterialButton style="width: 32px;height: 100%;padding: 0.3em 0.5em;" title="actions.zoom" on:click={() => }>
            <Icon size={0.9} id="zoomIn" white />
        </MaterialButton> -->

        {#if !hideOptions}
            <!-- show more -->
            <MaterialButton style="width: 32px;height: 100%;padding: 0.3em 0.5em;border-bottom-right-radius: 10px;{showDropdown ? '' : 'opacity: 0.8;'}" title="create_show.more_options" icon="more" on:click={() => (showDropdown = !showDropdown)} white={!showDropdown}>
                <!-- prevent force "white" -->
                <span style="display: none;"></span>
            </MaterialButton>
        {/if}

        {#if showDropdown && currentShow}
            <div class="showDropdown" transition:fade={{ duration: 100 }} role="none" on:click={() => (showDropdown = false)}>
                <MaterialButton title="tooltip.notes" on:click={() => showNotesActive.set(!$showNotesActive)}>
                    <Icon id="notes" white={!$showNotesActive} />

                    {#if $showNotesActive}
                        <Icon id="check" size={0.7} white />
                    {/if}

                    <p><T id="tools.notes" /></p>
                </MaterialButton>

                <div class="DIVIDER"></div>

                <MaterialButton
                    title="timeline.toggle_timeline"
                    on:click={() => {
                        special.update((a) => ({ ...a, timelineActive: !a.timelineActive }))
                        autoOpenedTimeline.set(false)
                    }}
                >
                    <Icon id="timeline" white={!$special.timelineActive} />

                    {#if $special.timelineActive}
                        <Icon id="check" size={0.7} white />
                    {/if}

                    <p><T id="timeline.toggle_timeline" /></p>
                </MaterialButton>

                <div class="DIVIDER"></div>

                <MaterialButton title="context.lockForChanges" on:click={toggleShowLock}>
                    <Icon id="lock" white={!currentShow.locked} />

                    {#if currentShow.locked}
                        <Icon id="check" size={0.7} white />
                    {/if}

                    <p><T id="context.lockForChanges" /></p>
                </MaterialButton>
            </div>
        {/if}
    </div>
</div>

<style>
    /* header */

    .header {
        position: sticky;
        top: 0;
        left: 0;
        width: 100%;

        padding: 0.2em;
        padding-left: 0.8em;
        font-weight: 600;

        height: 30px;

        display: flex;
        align-items: center;

        backdrop-filter: blur(10px);

        border-bottom-left-radius: 10px;
        border-bottom-right-radius: 10px;

        background-color: rgb(0 0 0 / 0.3);

        z-index: 200;
    }
    .header.shadow {
        background-color: rgb(0 0 0 / 0.12);
        border-bottom: 1px solid var(--primary-lighter);
    }

    .header .right {
        height: 100%;

        display: flex;
        flex-shrink: 0;
        margin-left: auto;
    }

    /* 보낼 곳 */

    .sendTo {
        display: flex;
        align-items: center;
        gap: 8px;
        padding-inline-end: 8px;
        font-weight: normal;
    }
    .sendLabel {
        font-size: 0.75em;
        opacity: 0.6;
        white-space: nowrap;
    }
    .segment {
        display: flex;
        border: 1px solid var(--primary-lighter);
        border-radius: 5px;
        overflow: hidden;
    }
    .segment button {
        padding: 1px 10px;
        font-size: 0.75em;
        font-weight: 600;
        font-family: inherit;
        color: var(--text);
        background: transparent;
        border: none;
        cursor: pointer;
    }
    .segment button:hover {
        background-color: var(--primary-lighter);
    }
    .segment button:disabled {
        cursor: default;
        opacity: 0.6;
    }
    .segment button.on {
        background-color: var(--secondary);
        color: var(--secondary-text);
    }
    .segment button.announce.on {
        background-color: #34d399;
        color: #07251a;
    }

    /* name and notes */

    .name-notes {
        flex: 1;
        display: flex;
        align-items: center;
        gap: 0.5em;
        font-size: 0.9em;
        min-width: 0;
        overflow: hidden;
    }

    .name-notes .name {
        flex-shrink: 0;
        max-width: 90%;

        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    /* notes */

    .notes {
        padding: 0 8px;
        min-height: 30px;

        display: flex;
        align-items: center;
        justify-content: start;

        opacity: 0.7;
        font-size: 0.7em;
        font-weight: normal;
        flex: 1;
        min-width: 0;
    }

    .notes p {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .notes p :global(*) {
        display: inline;
    }

    .notes :global(a) {
        color: var(--text);
        opacity: 0.7;

        display: inline-flex;
        gap: 5px;
        align-items: flex-end;

        -webkit-user-drag: none;
    }
    .notes :global(a:hover) {
        opacity: 0.75;
    }
    .notes :global(a:active) {
        opacity: 0.9;
    }

    /* dropdown */

    .showDropdown {
        position: absolute;
        top: 31px;
        right: 5px;
        overflow: hidden;

        display: flex;
        flex-direction: column;
        align-items: flex-start;

        /* backdrop-filter: blur(10px);
        background-color: rgb(0 0 0 / 0.3); */

        background-color: var(--primary-darkest);
        border-radius: 6px;

        border: 1px solid var(--primary-lighter);

        z-index: 1;
    }

    .showDropdown :global(button) {
        width: 100%;
        justify-content: start;
        padding: 8px 12px;
        border-radius: 0;

        font-weight: normal;
        font-size: 0.9em;
    }

    .showDropdown .DIVIDER {
        width: 100%;
        height: 1px;
        background-color: var(--primary-lighter);
    }
</style>
