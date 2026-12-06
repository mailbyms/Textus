import {
  useCallback,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import { flushEditor } from "../../editor/editor-flush";
import {
  makeBlankTab,
  makeStartTab,
  type DocTab,
} from "../../document/doc-tabs";
import { lastViewMode } from "../../editor/modes/view-mode";

export interface TabState {
  tabs: DocTab[];
  setTabs: Dispatch<SetStateAction<DocTab[]>>;
  activeTabId: string;
  setActiveTabId: Dispatch<SetStateAction<string>>;
  /** Mirrors `tabs` synchronously. */
  tabsRef: MutableRefObject<DocTab[]>;
  /** tabsRef with every editor's still-debounced edit pulled in. */
  liveTabs: () => DocTab[];
  updateTab: (id: string, patch: Partial<DocTab>) => void;
  addBlankTab: () => void;
  /** Shows the start page in the one document slot. */
  addStartTab: () => void;
}

/**
 * This window's open documents and which one is showing, plus the plain
 * list operations on them.
 */
export function useTabState(): TabState {
  const [tabs, setTabs] = useState<DocTab[]>(() => [makeBlankTab()]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0].id);

  // Lets callbacks read the latest state without re-creating on every
  // keystroke.
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;

  // Anything that writes, hands off, reloads or judges dirtiness reads
  // through this. Patches the ref in place: the flush's onChange only lands
  // in `tabs` on the next render.
  const liveTabs = useCallback((): DocTab[] => {
    tabsRef.current = tabsRef.current.map((tab) => {
      const content = flushEditor(tab.id);
      return content === null || content === tab.content
        ? tab
        : { ...tab, content };
    });
    return tabsRef.current;
  }, []);

  const updateTab = useCallback((id: string, patch: Partial<DocTab>) => {
    setTabs((prev) =>
      prev.map((tab) => (tab.id === id ? { ...tab, ...patch } : tab)),
    );
  }, []);

  // One window, one document: a new blank document takes the place of the
  // one on screen. The start page becomes a blank document in place.
  const addBlankTab = useCallback(() => {
    const blank = { ...makeBlankTab(), ...lastViewMode() };
    setTabs([blank]);
    setActiveTabId(blank.id);
  }, []);

  const addStartTab = useCallback(() => {
    const start = makeStartTab();
    setTabs([start]);
    setActiveTabId(start.id);
  }, []);

  return {
    tabs,
    setTabs,
    activeTabId,
    setActiveTabId,
    tabsRef,
    liveTabs,
    updateTab,
    addBlankTab,
    addStartTab,
  };
}
