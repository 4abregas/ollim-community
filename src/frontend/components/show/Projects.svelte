<script lang="ts">
    import { onDestroy, onMount } from "svelte"
    import { fade } from "svelte/transition"
    import { uid } from "uid"
    import { Main } from "../../../types/IPC/Main"
    import type { Tree } from "../../../types/Projects"
    import { sendMain } from "../../IPC/main"
    import { activeProject, activeRename, dictionary, drawerTabsData, editingProjectTemplate, focusMode, folders, openedFolders, projects, projectTemplates, projectView, resized, showRecentlyUsedProjects, sorted, special } from "../../stores"
    import { startResizing, stopResizing } from "../../utils/cursor"
    import { translateText } from "../../utils/language"
    import { getAccess } from "../../utils/profile"
    import ShowsTabs from "../drawer/navigation/ShowsTabs.svelte"
    import { exportProject } from "../export/project"
    import { shareProjectLink } from "../export/projectLink"
    import { clone, keysToID, removeDuplicateValues, sortByName } from "../helpers/array"
    import { duplicateShow } from "../helpers/clipboard"
    import { history } from "../helpers/history"
    import { getDefaultProjectName, getProjectName, projectReplacers } from "../helpers/historyHelpers"
    import Icon from "../helpers/Icon.svelte"
    import { checkInput } from "../helpers/showActions"
    import T from "../helpers/T.svelte"
    import HiddenInput from "../inputs/HiddenInput.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import MaterialTextInput from "../inputs/MaterialTextInput.svelte"
    import DropArea from "../system/DropArea.svelte"
    import LibraryList from "./LibraryList.svelte"
    import ProjectContentList from "./ProjectContentList.svelte"
    import ProjectList from "./ProjectList.svelte"

    let tree: Tree[] = []

    if (Object.keys($projects).length) deleteDuplicatedProjects()
    function deleteDuplicatedProjects() {
        projects.set(removeDuplicateValues($projects))
    }

    // the old "recently used" list is replaced by the always visible playlists
    onMount(() => showRecentlyUsedProjects.set(false))

    let profile = getAccess("projects")
    let readOnly = profile.global === "read"
    let showsReadOnly = getAccess("shows").global === "read"

    $: f = Object.entries($folders)
        .filter(([id, a]) => !a.deleted && profile[id] !== "none")
        .map(([id, folder]) => ({ ...folder, id, type: "folder" as const }))
    $: p = Object.entries($projects)
        .filter(([_, a]) => !a.deleted)
        .map(([id, project]) => ({ ...project, parent: $folders[project.parent] ? project.parent : "/", id, shows: [] as any }))
    $: templates = sortByName(keysToID($projectTemplates)).filter((a) => !a.deleted)

    $: {
        let sortType = $sorted.projects?.type || "name"
        // sort by name regardless because project folders <= 0.9.5 doesn't have created date
        let sortedFolders = sortByName(f)
        let sortedProjects = sortByName(p)
        if (sortType === "created") {
            sortedFolders = sortedFolders.sort((a, b) => (b.created || 0) - (a.created || 0))
            sortedProjects = sortedProjects.sort((a, b) => (b.created || 0) - (a.created || 0))
        } else if (sortType === "modified") {
            sortedProjects = sortedProjects.sort((a, b) => (b.modified || 0) - (a.modified || 0))
        } else if (sortType === "name_des") {
            sortedFolders = sortedFolders.reverse()
            sortedProjects = sortedProjects.reverse()
        }

        // sort by archived state
        sortedProjects = sortedProjects.sort((a, b) => (!!a.archived === !!b.archived ? 0 : a.archived ? 1 : -1))

        tree = [...(sortedFolders as any), ...sortedProjects]

        // update parents (if folders are missing)
        tree = tree.map((a) => ({ ...a, parent: !$folders[a.parent] || $folders[a.parent].deleted ? "/" : a.parent }))

        folderSorted = []
        sortFolders()
        tree = folderSorted
    }

    let folderSorted: Tree[] = []
    function sortFolders(parent = "/", index = 0, path = "") {
        let filtered = tree.filter((a) => a.parent === parent).map((a) => ({ ...a, index, path }))
        filtered.forEach((folder) => {
            const rootParentId = path.split("/")[0] || folder.id
            if (profile[rootParentId] === "none") return

            const isReadOnly = profile[rootParentId] === "read"
            folder.readOnly = isReadOnly

            folderSorted.push(folder)
            if (folder.type !== "folder") return

            sortFolders(folder.id, index + 1, path + folder.id + "/")
        })
    }

    // SELECTION
    // playlist selected: the detail list shows the playlist items
    // otherwise (library category selected, or nothing): the detail list shows the presentations of the library category
    $: projectActive = !$projectView && $activeProject !== null
    $: currentProject = $activeProject ? $projects[$activeProject] : null
    // a playlist template that is being edited can be left for the library (to add presentations to it)
    $: libraryMode = !projectActive && ($projectView || !$editingProjectTemplate)
    $: librarySubTab = $drawerTabsData.shows?.activeSubTab || null

    function createProject(folder = false) {
        // a new playlist is renamed right away, but only from the playlists list view
        projectView.set(true)
        let parent = interactedFolder || ($folders[currentProject?.parent || ""] ? currentProject?.parent || "/" : "/")
        if (profile[parent] === "none" || tree.find((a) => a.id === parent)?.readOnly) parent = "/"
        history({ id: "UPDATE", newData: { replace: { parent } }, location: { page: "show", id: `project${folder ? "_folder" : ""}` } })
    }

    function createProjectTemplate() {
        const id = uid()
        const project = { name: "", parent: "/", shows: [], created: 0 }

        activeRename.set("project_" + id)

        history({ id: "UPDATE", newData: { data: project }, oldData: { id }, location: { page: "show", id: "project_template" } })
    }

    // files dropped from the computer should not be added as media folders (the library is not a media tab)
    function ignoreFileDrop(e: DragEvent) {
        if (!e.dataTransfer?.files?.length && ![...(e.dataTransfer?.items || [])].some((a) => a.kind === "file")) return
        e.stopPropagation()
        e.preventDefault()
    }

    function newCategory() {
        history({ id: "UPDATE", location: { page: "drawer", id: "category_shows" } })
    }

    // leave the playlist template editor
    function back() {
        projectView.set(true)
        showRecentlyUsedProjects.set(false)
        editingProjectTemplate.set("")
    }

    // most recently interacted with folder (to put new project inside)
    // if no project is opened this will also select an opened folder if any
    let interactedFolder = ""
    let previouslyOpened: string[] = []
    $: if ($openedFolders) checkInteraction()
    function checkInteraction() {
        if ($openedFolders.length > previouslyOpened.length) {
            $openedFolders.forEach((folderId) => {
                if (!previouslyOpened.includes(folderId)) interactedFolder = folderId
            })
        }
        previouslyOpened = clone($openedFolders)
    }
    $: if (!$folders[interactedFolder]) interactedFolder = ""

    // TEMPLATE

    async function createFromTemplate(e: any, id: string) {
        // prevent extra single click on (template) double click
        let { ctrl, doubleClick, target } = e.detail

        if (target.closest(".edit") || target.querySelector(".edit") || editActive || doubleClick) return

        let project = clone($projectTemplates[id])
        if (!project) return

        project.parent = interactedFolder || ($folders[currentProject?.parent || ""] ? currentProject?.parent || "/" : "/")

        if (project.name.includes("{") ? !ctrl : ctrl)
            project.name = getProjectName(project.parent, { default_project_name: project.name }) // replace actual name values
        else project.name = getProjectName(project.parent) // use default (auto) project name

        let projectId = uid()

        // duplicate any placeholder shows
        if (project.shows?.length) {
            project.shows = await Promise.all(
                project.shows.map(async (item) => {
                    if (item.type === "show_placeholder" && item.data?.showId) {
                        // const customName = getProjectName(item.name) - allow {} values...?
                        const newShowId = await duplicateShow(item.data.showId)
                        return { id: newShowId, type: "show" }
                    }
                    return item
                })
            )
        }

        history({ id: "UPDATE", newData: { data: project }, oldData: { id: projectId }, location: { page: "show", id: "project" } })
        setTimeout(() => activeRename.set("project_" + projectId))
    }

    let editActive = false
    function rename(value: string, id: string) {
        // if (editActive) return

        history({ id: "UPDATE", newData: { key: "name", data: value }, oldData: { id }, location: { page: "show", id: "project_template" } })

        // open template when renamed if empty
        if (!$projectTemplates[id]?.shows?.length) {
            activeProject.set(null)
            editingProjectTemplate.set(id)
            projectView.set(false)
        }
    }

    function importProject() {
        const extensions = ["project", "shows", "json", "zip"]
        const name = translateText("formats.project")
        sendMain(Main.IMPORT, { channel: "freeshow_project", format: { extensions, name } })
    }

    let addMenuOpen = false
    let addMenuPosition = ""
    function toggleAddMenu(e: any) {
        addMenuOpen = !addMenuOpen
        if (!addMenuOpen) return

        // open the menu right under the "+" button of the playlists header
        const rect = e.detail?.target?.closest?.("button")?.getBoundingClientRect()
        if (!rect) return
        addMenuPosition = `top: ${rect.bottom + 4}px;right: ${window.innerWidth - rect.right}px;max-height: ${window.innerHeight - rect.bottom - 40}px;`
    }

    let showProjectsOptions = false
    let showProjectDropdown = false

    function mousedown(e: any) {
        if (!e.target.closest(".projectDropdown") && !e.target.closest(".detailHeader .right")) showProjectDropdown = false
        if (!e.target.closest(".addMenu") && !e.target.closest(".addButton")) addMenuOpen = false
    }

    // options

    function updateSpecial(value: any, key: string, allowEmpty = false) {
        special.update((a) => {
            if (!allowEmpty && !value) delete a[key]
            else a[key] = value

            return a
        })
    }

    $: projectName = $special.default_project_name ?? getDefaultProjectName()

    let projectReplacerTitle = getReplacerTitle()
    function getReplacerTitle() {
        let titles: string[] = []
        projectReplacers.forEach((a) => {
            if (a.id === "D0") titles.push("")
            else titles.push(`• <b>${a.title}:</b> {${a.id}}`)
        })

        return titles.join("<br>")
    }

    function toggleSectionsCollapsed() {
        updateProject("sectionsCollapsed", !currentProject?.sectionsCollapsed)
    }
    function lockSections() {
        updateProject("sectionsLocked", !currentProject?.sectionsLocked)
    }

    function updateProject(key: string, value: any) {
        const projectId = $activeProject || ""
        projects.update((a) => {
            if (!a[projectId]) return a

            a[projectId][key] = value
            return a
        })
    }

    function handleKeydown(e: KeyboardEvent) {
        if (addMenuOpen && e.key === "Escape") {
            addMenuOpen = false
            e.preventDefault()
            e.stopPropagation()
        }
    }

    // scroll the outline to the opened playlist
    let outlineElem: HTMLElement | undefined
    $: if ($activeProject && outlineElem && tree.length) setTimeout(scrollToActive, 150)
    function scrollToActive() {
        const buttons = [...(outlineElem?.querySelectorAll("#projectsArea button") || [])]
        const active = buttons.findLast((a) => a.classList.contains("isActive"))
        active?.scrollIntoView({ block: "nearest" })
    }

    // OUTLINE HEIGHT (library + playlists above the detail list)

    const DEFAULT_OUTLINE_HEIGHT = 300
    const MIN_OUTLINE_HEIGHT = 90
    const MIN_DETAIL_HEIGHT = 160
    let mainElem: HTMLElement | undefined
    let outlineHeight = $resized.leftOutline || DEFAULT_OUTLINE_HEIGHT

    let resizing: null | { startY: number; startHeight: number } = null
    function startResize(e: MouseEvent) {
        e.preventDefault()
        startResizing("ns-resize")
        resizing = { startY: e.clientY, startHeight: outlineHeight }
    }
    function moveResize(e: MouseEvent) {
        if (!resizing) return

        const maxHeight = Math.max(MIN_OUTLINE_HEIGHT, (mainElem?.clientHeight || 600) - MIN_DETAIL_HEIGHT)
        outlineHeight = Math.min(maxHeight, Math.max(MIN_OUTLINE_HEIGHT, resizing.startHeight + e.clientY - resizing.startY))
    }
    function stopResize() {
        if (!resizing) return

        resizing = null
        stopResizing()
        resized.update((a) => ({ ...a, leftOutline: outlineHeight }))
    }
    function resetResize() {
        outlineHeight = DEFAULT_OUTLINE_HEIGHT
        resized.update((a) => ({ ...a, leftOutline: outlineHeight }))
    }
    onDestroy(() => {
        if (resizing) stopResizing()
    })
</script>

<svelte:window on:keydown={checkInput} on:keydown|capture={handleKeydown} on:mousedown={mousedown} on:mousemove={moveResize} on:mouseup={stopResize} />

<div class="main" class:focusMode={$focusMode} bind:this={mainElem}>
    {#if $focusMode}
        <ProjectContentList {tree} />
    {:else}
        <div class="outlineWrap" style="height: {outlineHeight}px">
            <div class="outline" class:libraryMode bind:this={outlineElem}>
                <!-- LIBRARY -->
                <div class="sectionHeader" data-title={translateText("tabs.shows_info", $dictionary)}>
                    <p><T id="library.title" /></p>
                    <MaterialButton style="width: 26px;height: 100%;padding: 0;" title="new.category" disabled={showsReadOnly} on:click={newCategory}>
                        <Icon id="add" size={0.9} white />
                    </MaterialButton>
                </div>
                <div class="libraryTabs context #category_shows" on:drop|capture={ignoreFileDrop} role="none">
                    <DropArea id="navigation" selectChildren>
                        <ShowsTabs compact />
                    </DropArea>
                </div>

                <!-- PLAYLISTS -->
                <div id="projectsButtons" class="sectionHeader context #projects" data-title={translateText("<b>remote.projects</b><br>guide_description.project_manage<br>guide_description.project_create", $dictionary)}>
                    {#if showProjectsOptions}
                        <MaterialButton style="width: 26px;height: 100%;padding: 0;" icon="back" iconSize={0.9} title="actions.back" on:click={() => (showProjectsOptions = false)} />
                    {/if}
                    <p style="flex: 1;"><T id="remote.projects" /></p>
                    {#if !showProjectsOptions}
                        <MaterialButton class="addButton" style="width: 26px;height: 100%;padding: 0;" title={addMenuOpen ? "actions.close" : "context.addToProject"} disabled={readOnly} on:click={toggleAddMenu}>
                            <Icon id="add" size={0.9} white style={addMenuOpen ? "transform: rotate(135deg);" : ""} />
                        </MaterialButton>
                    {/if}
                </div>

                {#if showProjectsOptions}
                    <div class="options">
                        <MaterialTextInput label="settings.default_project_name<span style='opacity: 0.5;padding-left: 8px;font-size: 0.8em;color: var(--text);'>{getProjectName('', $special)}</span>" title={projectReplacerTitle} value={projectName} defaultValue={getDefaultProjectName()} on:change={(e) => updateSpecial(e.detail, "default_project_name", true)} />
                    </div>
                {:else}
                    <div id="projectsArea" class="playlistTree {readOnly ? '' : 'context #projects'}" class:inactive={libraryMode}>
                        <DropArea id="projects">
                            <ProjectList {tree} {readOnly} />
                        </DropArea>
                    </div>

                    {#if templates.length}
                        <div class="projectTemplates">
                            <div class="title">{translateText("actions.project_template", $dictionary)}</div>
                            {#each templates as project}
                                <MaterialButton id={project.id} style="width: 100%;padding: 0.1rem 0.65rem;font-weight: normal;" on:click={(e) => createFromTemplate(e, project.id)} class="context #project_template{readOnly ? '_readonly' : ''}" isActive={$activeProject === project.id} tab>
                                    <Icon id="templates" white={$projects[project.id]?.archived} />
                                    <HiddenInput value={project.name} id={"project_" + project.id} on:edit={(e) => rename(e.detail.value, project.id)} bind:edit={editActive} />
                                </MaterialButton>
                            {/each}
                        </div>
                    {/if}
                {/if}
            </div>

            {#if addMenuOpen}
                <div class="addMenu" style={addMenuPosition} transition:fade={{ duration: 80 }} role="none" on:click={() => (addMenuOpen = false)}>
                    <MaterialButton variant="outlined" icon="project" title="<b>new.project</b><br>tooltip.project" on:click={() => createProject()}>
                        <T id="formats.project" />
                    </MaterialButton>

                    <MaterialButton variant="outlined" icon="folder" title="new.folder" on:click={() => createProject(true)} white>
                        <T id="media.folder_type" />
                    </MaterialButton>

                    <div class="group-spacer" />

                    <MaterialButton variant="outlined" icon="templates" title="actions.project_template" on:click={createProjectTemplate} white>
                        <T id="actions.project_template" />
                    </MaterialButton>

                    <div class="group-spacer" />

                    <MaterialButton variant="outlined" icon="import" title="actions.import: formats.project" on:click={importProject} white>
                        <T id="actions.import" />

                        <div class="actionType">
                            <Icon id="folder" size={0.7} white />
                        </div>
                    </MaterialButton>

                    <div class="group-spacer" />

                    <MaterialButton variant="outlined" icon="options" title="edit.options" on:click={() => (showProjectsOptions = true)} white>
                        <T id="edit.options" />
                    </MaterialButton>
                </div>
            {/if}
        </div>

        <!-- svelte-ignore a11y-no-static-element-interactions -->
        <div class="resizer" class:active={!!resizing} on:mousedown={startResize} on:dblclick={resetResize}></div>

        <!-- DETAIL LIST -->
        <div class="detail">
            {#if projectActive}
                <div class="detailHeader context #projectTab" data-title={translateText("remote.project: ", $dictionary) + `<b>${currentProject?.name || ""}</b>`}>
                    <p class="name">
                        {#if currentProject?.name}
                            {currentProject.name}
                        {:else}
                            <span style="opacity: 0.5;font-style: italic;"><T id="main.unnamed" /></span>
                        {/if}
                        <span class="count">{translateText("library.playlist_items", $dictionary, [String(currentProject?.shows?.length || 0)])}</span>
                    </p>

                    <div class="right">
                        <MaterialButton style="width: 32px;height: 100%;padding: 0.3em 0.5em;{showProjectDropdown ? '' : 'opacity: 0.8;'}" title="create_show.more_options" icon="more" on:click={() => (showProjectDropdown = !showProjectDropdown)} white={!showProjectDropdown}>
                            <!-- prevent force "white" -->
                            <span style="display: none;"></span>
                        </MaterialButton>

                        {#if showProjectDropdown && currentProject}
                            <!-- WIP use context menu style -->
                            <div class="projectDropdown" transition:fade={{ duration: 100 }} role="none" on:click={() => (showProjectDropdown = false)}>
                                {#if currentProject.sourcePath}
                                    <MaterialButton title="actions.save_to_file" icon="save" on:click={() => exportProject(currentProject, $activeProject || "", currentProject.sourcePath)} white>
                                        <T id="actions.save_to_file" />
                                    </MaterialButton>
                                {/if}

                                <!-- export -->
                                <!-- WIP set sourcePath to export path -->
                                <MaterialButton title="actions.export" icon="export" on:click={() => exportProject(currentProject, $activeProject || "")} white>
                                    <T id="actions.export" />
                                </MaterialButton>

                                <MaterialButton title="export.data_link" icon="bind" on:click={() => shareProjectLink(currentProject, $activeProject || "")} white>
                                    <T id="export.data_link" />
                                </MaterialButton>

                                <div class="DIVIDER"></div>

                                <MaterialButton title="timeline.toggle_timeline" on:click={() => special.update((a) => ({ ...a, projectTimelineActive: !a.projectTimelineActive }))}>
                                    <Icon id="timeline" white={!$special.projectTimelineActive} />

                                    {#if $special.projectTimelineActive}<Icon id="check" size={0.7} white />{/if}

                                    <p><T id="timeline.toggle_timeline" /></p>
                                </MaterialButton>

                                {#if currentProject.shows?.some((a) => a.type === "section")}
                                    <div class="DIVIDER"></div>

                                    <MaterialButton title="actions.collapsed" icon="collapse" on:click={() => toggleSectionsCollapsed()} white={!currentProject.sectionsCollapsed}>
                                        {#if currentProject.sectionsCollapsed}<Icon id="check" size={0.7} white />{/if}

                                        <T id="actions.collapsed" />
                                    </MaterialButton>

                                    <MaterialButton title="actions.lock_sections" icon="lock" on:click={() => lockSections()} white={!currentProject.sectionsLocked}>
                                        {#if currentProject.sectionsLocked}<Icon id="check" size={0.7} white />{/if}

                                        <T id="actions.lock_sections" />
                                    </MaterialButton>
                                {/if}
                            </div>
                        {/if}
                    </div>
                </div>

                <ProjectContentList {tree} />
            {:else if $editingProjectTemplate && !$projectView}
                <div class="detailHeader">
                    <MaterialButton style="width: 32px;height: 100%;padding: 0.3em 0.5em;" icon="back" iconSize={1.1} title="remote.projects" on:click={back} />

                    <p class="name">{$projectTemplates[$editingProjectTemplate]?.name || ""}</p>

                    <div class="right" style="display: flex;align-items: center;margin-right: 8px;opacity: 0.6;" data-title={translateText("actions.project_template", $dictionary)}>
                        <Icon id="templates" size={0.9} white />
                    </div>
                </div>

                <ProjectContentList tree={[]} isTemplate />
            {:else}
                <LibraryList active={librarySubTab} />
            {/if}
        </div>
    {/if}
</div>

<style>
    .main {
        position: relative;
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        overflow: hidden;
    }

    /* OUTLINE: library + playlists */

    .outlineWrap {
        position: relative;
        display: flex;
        flex-direction: column;
        flex: none;
        min-height: 0;
    }

    .outline {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
    }

    .sectionHeader {
        position: sticky;
        top: 0;
        z-index: 2;
        flex: none;

        display: flex;
        align-items: center;
        justify-content: space-between;

        height: 28px;
        padding-inline-start: 12px;
        padding-inline-end: 2px;

        font-size: 0.78rem;
        font-weight: 600;
        letter-spacing: 0.02em;

        background-color: var(--primary-darkest);
        border-top: 1px solid var(--primary-lighter);
        border-bottom: 1px solid var(--primary-lighter);
    }
    .sectionHeader:first-child {
        border-top: none;
    }
    .sectionHeader p {
        opacity: 0.75;
    }

    /* the categories / playlists as a flat list (no boxed sections) */
    .libraryTabs :global(.tabSection),
    .playlistTree :global(.fullTree) {
        gap: 0;
        padding: 0;
        margin: 0;
    }
    .libraryTabs :global(.section),
    .playlistTree :global(.rootFolder) {
        margin: 0;
        border: none;
        border-radius: 0;
        background-color: transparent;
    }
    .libraryTabs :global(.section:empty) {
        display: none;
    }
    .libraryTabs :global(.droparea) {
        overflow: visible;
    }
    .playlistTree :global(.rootFolder .title) {
        display: none;
    }
    .playlistTree :global(.droparea) {
        overflow: visible;
    }
    .playlistTree {
        flex: none;
        min-height: 40px;
    }

    /* only the selected section (library or playlist) is highlighted */
    .outline.libraryMode .playlistTree :global(button.isActive),
    .outline:not(.libraryMode) .libraryTabs :global(button.isActive) {
        background-color: transparent !important;
        border-left: 4px solid var(--primary-darker) !important;
    }

    .projectTemplates {
        flex: none;
        display: flex;
        flex-direction: column;
        border-top: 1px solid var(--primary-lighter);
    }
    .title {
        font-weight: 500;
        padding: 4px 14px;
        font-size: 0.8rem;
        opacity: 0.8;
        background: var(--primary-darkest);
        border-bottom: 1px solid var(--primary-lighter);
    }

    .options {
        padding: 8px;
        padding-top: 10px;
    }

    .resizer {
        position: relative;
        flex: none;
        height: 4px;
        background-color: var(--primary-lighter);
        cursor: ns-resize;
        z-index: 3;
    }
    .resizer::after {
        /* easier to grab */
        content: "";
        position: absolute;
        inset: -4px 0;
    }
    .resizer.active,
    .resizer:hover {
        background-color: var(--secondary);
    }

    /* DETAIL */

    .detail {
        position: relative;
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        overflow: hidden;
    }

    .detailHeader {
        position: relative;
        flex: none;
        z-index: 3;

        display: flex;
        align-items: center;
        justify-content: space-between;

        height: 30px;
        padding-inline-start: 12px;
        font-weight: 600;

        background-color: var(--primary-darkest);
        border-bottom: 1px solid var(--primary-lighter);
    }
    .detailHeader .name {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: baseline;
        gap: 8px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    .detailHeader .count {
        font-size: 0.75em;
        font-weight: normal;
        opacity: 0.55;
    }
    .detailHeader .right {
        position: relative;
        height: 100%;
    }

    /* add menu */

    /* +/x rotate */
    .main :global(svg) {
        transition: transform 0.2s ease;
    }

    .addMenu {
        position: fixed;
        z-index: 400;

        display: flex;
        flex-direction: column;
        gap: 2px;

        overflow-y: auto;
        overflow-x: hidden;

        background: rgba(0, 0, 0, 0.15);
        backdrop-filter: blur(15px);
        border-radius: 25px;
        border: 1px solid rgba(255, 255, 255, 0.08);
        padding: 6px;
    }

    .addMenu :global(button) {
        justify-content: start;
        padding: 10px 16px;

        border-radius: 50px;

        /* for overflow shrinking */
        min-height: 35px;
    }

    /* remove blur from individual buttons to avoid double blur */
    .addMenu :global(button .surface) {
        backdrop-filter: none !important;
        background: rgba(255, 255, 255, 0.03) !important;
    }

    .group-spacer {
        height: 6px;
    }

    .actionType {
        position: absolute;
        top: 50%;
        right: 14px;
        transform: translateY(-50%);

        display: flex;
        align-items: center;

        opacity: 0.2;
    }

    /* dropdown */

    .projectDropdown {
        position: absolute;
        top: 31px;
        right: 5px;
        overflow: hidden;

        display: flex;
        flex-direction: column;
        align-items: flex-start;

        background-color: var(--primary-darkest);
        border-radius: 6px;

        border: 1px solid var(--primary-lighter);

        z-index: 5;
    }

    .projectDropdown :global(button) {
        width: 100%;
        justify-content: start;
        padding: 8px 12px;
        border-radius: 0;

        font-weight: normal;
        font-size: 0.9em;
    }

    .projectDropdown .DIVIDER {
        width: 100%;
        height: 1px;
        background-color: var(--primary-lighter);
    }

    /* +/x rotate animation */
    :global(.addButton svg) {
        transition: transform 0.2s ease !important;
    }
</style>
