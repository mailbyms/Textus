import { useCallback, useEffect, useRef, useState } from "react";
import { useLatest } from "../utils/hooks/useLatest";
import { thisWindow } from "../platform/this-window";
import { canOpenFolder } from "../platform/capabilities";
import { fs, session, windowIpc } from "../platform/ipc";
import { getUiState, setUiState } from "../storage/ui-state";
import { useSettings } from "../prefs/SettingsContext";
import { showMessage } from "../ui/app-dialog";
import { dirname } from "../utils/path";
import { agentRootOnClose, agentRootOnOpen } from "../sidebar/agent-root";

/** The folder the last session had open, for the window that restores the
 *  session; later windows start without one. */
function restoredFolder(restoreSession: boolean): string | null {
  if (!canOpenFolder || !restoreSession) return null;
  try {
    if (thisWindow().label !== "main") return null;
  } catch {
    return null;
  }
  const saved = getUiState("openFolder");
  return typeof saved === "string" && saved ? saved : null;
}

function agentRootFromFolder(): string {
  const saved = getUiState("agentRootFromFolder");
  return typeof saved === "string" ? saved : "";
}

/**
 * One window's opened folder - what the AI's project and the note tools work
 * in. The folder becomes the AI's project folder unless the user chose
 * another.
 */
export function useOpenFolder({
  activePath,
  fallback,
  folderTooBroad,
}: {
  activePath: string | null;
  /** The folder used when no document is saved (iOS: Documents). */
  fallback: string | null;
  /** The refusal shown for the home folder or a drive root. */
  folderTooBroad: string;
}) {
  const { settings, setSettings } = useSettings();
  const [folder, setFolder] = useState<string | null>(() =>
    restoredFolder(settings.restoreSessionOnStartup),
  );
  // Set with the state, not after it: Close Project may come from a menu the
  // moment Open Project's dialog closes, before React has rendered.
  const folderRef = useRef(folder);
  // The AI's folder this window set, for the same reason: the settings it
  // wrote may not have come back yet when Close Project comes.
  const appliedAgentRoot = useRef<string | null>(null);

  // Read when a folder opens or closes, not captured: the menu bridge and
  // the pending-folder drain call these from long-lived handlers.
  const latest = useRef({
    folder,
    settings,
    setSettings,
    activePath,
    fallback,
  });
  useEffect(() => {
    latest.current = { folder, settings, setSettings, activePath, fallback };
  });

  const openFolder = useCallback((path: string) => {
    const now = latest.current;
    folderRef.current = path;
    setFolder(path);
    setUiState("openFolder", path);
    void session.addRecentFolder(path).catch(() => {});
    const agentRoot = agentRootOnOpen(
      now.settings.agentWorkspaceRoot,
      agentRootFromFolder(),
      path,
    );
    if (agentRoot !== null) {
      appliedAgentRoot.current = agentRoot;
      now.setSettings({ agentWorkspaceRoot: agentRoot });
      setUiState("agentRootFromFolder", agentRoot);
    }
  }, []);

  const closeFolder = useCallback(() => {
    const now = { ...latest.current, folder: folderRef.current };
    if (!now.folder) return;
    const agentRoot = agentRootOnClose(
      appliedAgentRoot.current ?? now.settings.agentWorkspaceRoot,
      agentRootFromFolder(),
      now.folder,
    );
    if (agentRoot !== null) {
      appliedAgentRoot.current = null;
      now.setSettings({ agentWorkspaceRoot: agentRoot });
      setUiState("agentRootFromFolder", "");
    }
    folderRef.current = null;
    setFolder(null);
    setUiState("openFolder", null);
  }, []);

  const openFolderDialog = useCallback(async () => {
    try {
      const picked = await fs.pickOpenFolder();
      if (picked) openFolder(picked);
    } catch (err) {
      if (String(err).includes("TOO_BROAD")) void showMessage(folderTooBroad);
    }
  }, [openFolder, folderTooBroad]);

  // A recent folder chosen while no window was open: this window was
  // opened to show it. Taken once.
  const open = useLatest(openFolder);
  useEffect(() => {
    void windowIpc
      .takePendingOpenFolder()
      .then((path) => path && open.current(path))
      .catch(() => {});
  }, [open]);

  return {
    folder,
    /** What the note tools fall back to: the document's own folder. */
    folderRoot: folder ?? (activePath ? dirname(activePath) : fallback),
    openFolder,
    openFolderDialog,
    closeFolder,
  };
}
