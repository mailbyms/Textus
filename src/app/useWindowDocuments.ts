import { useProjectTabs } from "./start-project";
import { useCallback, useEffect, useMemo } from "react";
import {
  registerNoteCompletion,
  setNoteCompletionRoot,
} from "../sidebar/note-completion";
import { useAutosave } from "../document/autosave";
import { useLastCarets } from "../document/last-carets";
import { useActiveDocument } from "./useActiveDocument";
import { useOpenFolder } from "./useOpenFolder";
import { useSessionPaths, useWindowTitle } from "./useWindowSession";
import { useFileOpening } from "./useFileOpening";
import { useHelpTabs } from "./useHelpTabs";
import { useSaveTabs } from "./useSaveTabs";
import { useDraftTitles } from "../ai/doc-title";
import { useZenMode } from "./useZenMode";
import { useSourceModes } from "./useSourceModes";
import { useTabRemoval } from "./close-flow";
import { usePracticeTab } from "./onboarding-wiring";
import { usePluginWindow } from "../plugins/usePluginWindow";
import type { WindowShell } from "./useWindowShell";
import type { Settings } from "../prefs/SettingsContext";
import type { Strings } from "../i18n/strings";

/**
 * A window's documents: the active one, the sidebar folder, opening,
 * saving, closing, view modes and tabs moving between windows.
 */
export function useWindowDocuments({
  shell,
  settings,
  t,
}: {
  shell: WindowShell;
  settings: Settings;
  t: Strings;
}) {
  const { tabState, tutorial, setPendingClose } = shell;
  const { tabs, setTabs, activeTabId } = tabState;
  const active = useActiveDocument(tabs, activeTabId, t);
  const { activeTab, documentsFolder, activeTitle } = active;
  const openFolder = useOpenFolder({
    activePath: activeTab.path,
    fallback: documentsFolder,
    folderTooBroad: t.folderTooBroad,
  });
  useWindowTitle(activeTitle);
  useSessionPaths(tabs);
  useProjectTabs(
    openFolder.folder,
    tabs.map((tab) => tab.path),
    activeTab.path,
  );

  const dialogFilters = useMemo(
    () => ({
      textFilter: t.openDialogText,
      wordFilter: t.openDialogWord,
      allFilter: t.openDialogAll,
    }),
    [t],
  );
  const opening = useFileOpening({
    tabState,
    dialogFilters,
    restoreCarets: settings.restoreSessionOnStartup,
    t,
    onWordDocumentOpened: shell.wordImported.opened,
  });
  useLastCarets(tabs, activeTabId, settings.restoreSessionOnStartup);
  const folderRoot = openFolder.folderRoot;
  // `[[` lists the folder's notes while no plugin completes it.
  useEffect(() => {
    setNoteCompletionRoot(folderRoot);
    return registerNoteCompletion(() => t.completionNotes);
  }, [folderRoot, t]);
  usePluginWindow({
    t,
    language: settings.language,
    rootPath: folderRoot,
    activePath: activeTab.path,
    tabState,
    openPathInTab: opening.openPathInTab,
    openFile: opening.openFile,
    // Defined below; read when a plugin asks.
    saveActiveTab: () => saving.saveTab(activeTab.id),
    closeActiveTab: () => requestCloseTab(activeTab.id),
  });

  const { openHelpTab } = useHelpTabs({
    tabState,
    language: settings.language,
    stopTutorial: tutorial.exit,
  });

  const { claimPracticeTab, startWelcomeTutorial } = usePracticeTab(
    tabState,
    tutorial.start,
  );

  const { evaluateTutorialDocumentChange } = shell;
  const handleChange = useCallback(
    (tabId: string, markdown: string) => {
      // Written in, a preview tab is kept.
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id !== tabId
            ? tab
            : {
                ...tab,
                content: markdown,
                ...(tab.preview && markdown !== tab.savedContent
                  ? { preview: false }
                  : {}),
              },
        ),
      );
      evaluateTutorialDocumentChange(tabId, markdown);
    },
    [setTabs, evaluateTutorialDocumentChange],
  );

  const aiTitleFor = useDraftTitles(
    tabs,
    settings.textusAi && settings.autoSuggestFilename
      ? settings.aiProvider
      : null,
    settings.writingModels[settings.aiProvider] || null,
  );
  const saving = useSaveTabs({
    tabState,
    t,
    autoSuggestFilename: settings.autoSuggestFilename,
    imageFolder: settings.imageFolder,
    folder: openFolder.folder,
    aiTitleFor,
  });
  const flushAutosave = useAutosave({
    tabs,
    activeTabId,
    enabled: settings.autosave,
    untitledToFile: openFolder.folder !== null,
    practiceTabId: tutorial.active ? tutorial.tabId : null,
    autosaveTab: saving.autosaveTab,
  });

  const zen = useZenMode();
  const modes = useSourceModes(tabState);

  const { removeTab, requestCloseTab } = useTabRemoval({
    tabState,
    cancelDraftFlushes: shell.cancelDraftFlushes,
    flushAutosave,
    setPendingClose,
    closeLastToStartPage: settings.closeLastToStartPage,
    t,
  });

  return {
    ...active,
    openFolder,
    ...opening,
    openHelpTab,
    claimPracticeTab,
    startWelcomeTutorial,
    handleChange,
    ...saving,
    flushAutosave,
    ...zen,
    ...modes,
    removeTab,
    requestCloseTab,
  };
}

export type WindowDocuments = ReturnType<typeof useWindowDocuments>;
