import { getUiState, setUiState } from "../storage/ui-state";
import type { ComponentType } from "react";
import { Outline } from "../sidebar/Outline";
import { OutlineTabIcon } from "../ui/icons";
import type { Strings } from "../i18n/strings";

/** What every sidebar panel is given: the document in front. */
export interface SidebarTabProps {
  t: Strings;
  activeContent: string;
  /** The document in front, for a jump inside it. */
  activeTabId: string;
}

/**
 * A sidebar tab: an id (what ui-state remembers), its button's name and
 * icon, and the panel it opens. Plugins add tabs of the same shape.
 */
export interface SidebarTabDef {
  id: string;
  label: (t: Strings) => string;
  Icon: ComponentType;
  Panel: ComponentType<SidebarTabProps>;
}

const BUILT_IN: SidebarTabDef[] = [
  {
    id: "outline",
    label: (t) => t.outlineTab,
    Icon: OutlineTabIcon,
    Panel: ({ activeContent, activeTabId }) => (
      <Outline content={activeContent} tabId={activeTabId} />
    ),
  },
];

const added: SidebarTabDef[] = [];

/** Where the sidebar opens with nothing remembered. */
export const DEFAULT_SIDEBAR_TAB = "outline";

/** Adds a tab after the built-in ones; the returned function takes it
 *  away again. An id already taken is refused. */
export function registerSidebarTab(tab: SidebarTabDef): () => void {
  if (sidebarTabs().some((t) => t.id === tab.id))
    throw new Error(`A sidebar tab "${tab.id}" is already registered.`);
  added.push(tab);
  return () => {
    const at = added.indexOf(tab);
    if (at >= 0) added.splice(at, 1);
  };
}

/** The tabs, in the header's order: as the user dragged them, a tab new
 *  since then where it comes. */
export function sidebarTabs(): SidebarTabDef[] {
  const kept = getUiState("sidebarTabOrder");
  return orderTabs([...BUILT_IN, ...added], Array.isArray(kept) ? kept : []);
}

/** `tabs` in `order`, those it doesn't name kept after the one before them. */
export function orderTabs<T extends { id: string }>(
  tabs: readonly T[],
  order: readonly string[],
): T[] {
  const out = order
    .map((id) => tabs.find((tab) => tab.id === id))
    .filter((tab): tab is T => !!tab);
  tabs.forEach((tab, i) => {
    if (out.includes(tab)) return;
    const before = i > 0 ? out.indexOf(tabs[i - 1]) : -1;
    out.splice(before + 1, 0, tab);
  });
  return out;
}

/** The tabs' order after `id` is dropped on `target`'s place. */
export function moveSidebarTab(id: string, target: string): void {
  const ids = sidebarTabs().map((tab) => tab.id);
  const from = ids.indexOf(id);
  const to = ids.indexOf(target);
  if (from < 0 || to < 0 || from === to) return;
  ids.splice(from, 1);
  ids.splice(to, 0, id);
  setUiState("sidebarTabOrder", ids);
}

/** The tab with this id, or Outline for one no longer there. */
export function sidebarTab(id: string): SidebarTabDef {
  return sidebarTabs().find((t) => t.id === id) ?? BUILT_IN[0];
}
