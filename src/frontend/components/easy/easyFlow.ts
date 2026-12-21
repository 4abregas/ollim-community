import { get } from "svelte/store";
import type { Outputs } from "../../../types/Output";
import type { ProjectShowRef } from "../../../types/Projects";
import type { OutSlide } from "../../../types/Show";
import {
  activeProject,
  activeShow,
  outLocked,
  outputs,
  projects,
  shows,
  showsCache,
  special,
} from "../../stores";
import {
  easyHook,
  playFolder,
  togglePlayingMedia,
} from "../../utils/shortcuts";
import { clone } from "../helpers/array";
import { isAnnouncementShow } from "../helpers/announcementShow";
import { getAllActiveOutputIds, setOutput } from "../helpers/output";
import { OutputHelper } from "../helpers/OutputHelper";
import { loadShows } from "../helpers/setShow";
import { _show } from "../helpers/shows";
import {
  getFewestOutputLines,
  playPdf,
  selectProjectShow,
} from "../helpers/showActions";
import { clearBackground, clearSlide } from "../output/clear";
import { createAirHistory, type AirSnapshot } from "./airHistory";
import { getLocatedPathCached } from "../helpers/media";
import {
  findAirIndex,
  getFlowTarget,
  getValidBrowsedIndex,
  type FlowContext,
  type FlowDirection,
  type FlowItem,
  type FlowTarget,
} from "./nextTarget";
import { pickPrimaryOutputId } from "./primaryOutput";

// Glue between the stores and the pure next / previous model (nextTarget.ts). Main window only.

/** The output the easy screen mirrors and follows (see primaryOutput.ts). */
export function getPrimaryOutputId(all: Outputs = get(outputs)): string {
  return pickPrimaryOutputId(all);
}

export function getPlaylistItems(): (ProjectShowRef & { id: string })[] {
  const items = get(projects)[get(activeProject) || ""]?.shows || [];
  // a damaged entry must not shift the indexes
  return items.map((item) =>
    item && typeof item === "object"
      ? item
      : ({ id: "", type: "section" } as ProjectShowRef),
  );
}

export function getBrowsedIndex(): number | null {
  if (!get(activeProject)) return null;
  return getValidBrowsedIndex(getPlaylistItems(), get(activeShow));
}

/** The playlist items as flow items, with the located path of moved media as a second id. */
export function toFlowItems(
  items: (ProjectShowRef & { id: string })[],
): FlowItem[] {
  return items.map((item) => {
    const type = item.type || "show";
    const located =
      type === "pdf" ||
      type === "image" ||
      type === "video" ||
      type === "player"
        ? getLocatedPathCached(item.id)
        : "";
    return located && located !== item.id
      ? { ...item, altIds: [located] }
      : item;
  });
}

/** Index of the on-air playlist item (same detection as 다음 / 이전). */
export function getAirIndex(
  items: (ProjectShowRef & { id: string })[],
  out: { slide?: OutSlide | null; background?: any } | undefined,
  browsedIndex: number | null,
  _updater: any = null,
): number | null {
  return findAirIndex(
    toFlowItems(items),
    {
      slide: out?.slide || null,
      backgroundId: out?.background?.path || out?.background?.id || "",
    },
    browsedIndex,
  );
}

/** The layout a playlist item is played with: its own layout if it still exists, else the active one. */
export function resolveItemLayout(
  item: FlowItem,
  _updater: any = null,
): string {
  const show = get(showsCache)[item.id];
  if (!show) return "";
  return item.layout && show.layouts?.[item.layout]
    ? item.layout
    : show.settings?.activeLayout || "";
}

function isPlainStep(item: FlowItem, step: OutSlide): boolean {
  if (step.line || step.itemClickReveal || step.revealCount) return false;
  if (getFewestOutputLines() > 0) return false;

  const ref = _show(item.id)
    .layouts([step.layout || resolveItemLayout(item)])
    .ref()[0];
  const slide = _show(item.id)
    .slides([(ref || [])[step.index ?? -1]?.id])
    .get()?.[0];
  if (!slide) return false;
  const items = Array.isArray(slide.items) ? slide.items : [];
  return !items.some((a) => a?.clickReveal || a?.lineReveal);
}

export function buildFlowContext(): FlowContext {
  const all = get(outputs);
  const outputId = getPrimaryOutputId(all);
  const out = all[outputId]?.out;

  return {
    items: toFlowItems(getPlaylistItems()),
    onAir: {
      slide: out?.slide || null,
      backgroundId: out?.background?.path || out?.background?.id || "",
    },
    browsedIndex: getBrowsedIndex(),
    nextItemOnLastSlide: get(special).nextItemOnLastSlide !== false,
    isAnnouncement: (item) =>
      (item.type || "show") === "show" && isAnnouncementShow(item.id),
    stepSlide: (item, from, direction) => {
      // not loaded yet (a presentation that failed to load counts as having no slides, so it is skipped)
      if (!get(showsCache)[item.id])
        return failedLoads.has(item.id) || !get(shows)[item.id]
          ? null
          : undefined; // deleted / unloadable presentations are skipped
      const base: OutSlide = from
        ? { ...from }
        : { id: item.id, layout: resolveItemLayout(item) };
      return OutputHelper.peekStep(outputId, base, direction === "next");
    },
    isPlainStep,
  };
}

/** The next / previous target for the current state (no side effects). */
export function peekFlowTarget(direction: FlowDirection): FlowTarget | null {
  return getFlowTarget(buildFlowContext(), direction);
}

const failedLoads = new Set<string>();
/** Loads presentations; the ones that still are not there afterwards are remembered, so nothing asks for them again and again. */
export async function loadMissing(ids: string[]) {
  const wanted = ids.filter(
    (id) => !failedLoads.has(id) && get(shows)[id] && !get(showsCache)[id],
  );
  if (!wanted.length) return;
  await loadShows(wanted);
  wanted.forEach((id) => {
    if (!get(showsCache)[id]) failedLoads.add(id);
  });
}
export function hasFailedLoad(id: string) {
  return failedLoads.has(id);
}

async function ensurePlaylistLoaded() {
  await loadMissing(
    getPlaylistItems()
      .filter((a) => (a.type || "show") === "show" && a.id)
      .map((a) => a.id),
  );
}

/** 다음 / 이전: puts exactly the previewed target on air. */
export async function advance(direction: FlowDirection) {
  if (get(outLocked)) return;
  await ensurePlaylistLoaded();

  const ctx = buildFlowContext();
  const target = getFlowTarget(ctx, direction);
  // nothing to play, or a presentation that could not be loaded
  if (!target || target.kind === "loading") return;

  const airIndex = findAirIndex(ctx.items, ctx.onAir, ctx.browsedIndex);

  if (target.kind === "slide") {
    // the preview follows the primary output; every other output takes its own step (its own slide bindings / line steps) from its own position
    const primary = getPrimaryOutputId();
    const forward = direction === "next";
    getAllActiveOutputIds().forEach((id) => {
      let step = target.slide;
      if (id !== primary) {
        const own = get(outputs)[id]?.out?.slide;
        const sameShow =
          !!own &&
          own.id === target.slide.id &&
          own.layout === target.slide.layout;
        const base: OutSlide = sameShow
          ? { ...own! }
          : { id: target.slide.id, layout: target.slide.layout };
        const ownStep = OutputHelper.peekStep(id, base, forward);
        // no step for this output (its slides are bound elsewhere, or it is at the end): leave it as it is
        if (!ownStep) return;
        step = { ...ownStep, projectIndex: target.itemIndex };
      }
      OutputHelper.playStep(id, step);
    });
  } else if (target.kind === "pdf") {
    const item = ctx.items[target.itemIndex];
    // playPdf moves one page from the page it is given
    await playPdf(
      {
        id: item.id,
        type: "pdf",
        name: item.name,
        page: target.page + (direction === "next" ? -1 : 1),
        pages: target.pages,
      },
      direction === "next",
    );
  } else {
    await playItem(ctx.items[target.itemIndex], target.itemIndex);
  }

  if (target.itemIndex === airIndex) return;

  // mark the item that was left as played (like the playlist does) and keep the browsing in step when the operator was following the flow
  if (airIndex !== null) {
    projects.update((a) => {
      const item = a[get(activeProject) || ""]?.shows?.[airIndex];
      if (item && typeof item === "object") item.played = direction === "next";
      return a;
    });
    if (ctx.browsedIndex === airIndex) selectProjectShow(target.itemIndex);
  } else if (target.itemIndex !== ctx.browsedIndex) {
    // nothing was on air: the browsing starts following the flow
    selectProjectShow(target.itemIndex);
  }
}

/** Plays one playlist item that is not a presentation (the "지금 재생" button, and 다음 onto such an item). Same paths as the playlist double click and the media shortcut. */
export async function playItem(
  item: FlowItem,
  index: number | undefined = undefined,
) {
  if (get(outLocked)) return;
  const type = item.type || "show";

  if (
    type === "image" ||
    type === "video" ||
    type === "player" ||
    type === "audio"
  ) {
    await togglePlayingMedia(null, false, false, {
      id: item.id,
      type,
      index,
      name: item.name,
    } as any);
  } else if (type === "pdf") {
    await playPdf(
      { id: item.id, type: "pdf", name: item.name },
      false,
      false,
      0,
    );
  } else if (type === "camera" || type === "screen" || type === "ndi") {
    setOutput("background", { id: item.id, type });
  } else if (type === "overlay") {
    setOutput("overlays", item.id, false, "", true);
  } else if (type === "effect") {
    setOutput("effects", item.id, false, "", true);
  } else if (type === "folder") {
    await playFolder(item.id);
  }
}

/** Items shown as one large tile with a play button in the slide dock (everything that is not a presentation or a plain separator). */
export function hasPlayButton(type: string | undefined) {
  return (
    !!type &&
    type !== "show" &&
    type !== "section" &&
    type !== "DIVIDER" &&
    type !== "show_placeholder" &&
    type !== "ppt"
  );
}

// ON-AIR HISTORY ("이전에 표시한 화면으로")

export const airHistory = createAirHistory();

export function readAirSnapshot(): AirSnapshot {
  const out = get(outputs)[getPrimaryOutputId()]?.out;
  return {
    slide: out?.slide ? clone(out.slide) : null,
    background: out?.background ? clone(out.background) : null,
  };
}

export function goBackOnAir() {
  if (get(outLocked)) return;
  const snapshot = airHistory.back();
  if (!snapshot) return;

  if (snapshot.slide) setOutput("slide", clone(snapshot.slide));
  else clearSlide(true);

  if (snapshot.background) setOutput("background", clone(snapshot.background));
  else clearBackground();
}

// keys pressed in an output window (and modified flow keys) are routed here by utils/shortcuts.ts
easyHook.advance = (direction) => {
  advance(direction);
};
