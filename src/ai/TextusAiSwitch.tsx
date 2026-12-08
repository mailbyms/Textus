import { useEffect, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { useSettings } from "../prefs/SettingsContext";
import { announce } from "../ui/announce";
import { AssistantIcon } from "../ui/icons";
import { Tooltip } from "../ui/Tooltip";
import { Presence } from "../ui/usePresence";
import { ContextMenu, type ContextMenuItem } from "../ui/ContextMenu";
import "./textus-ai-switch.css";

/** How long "Pause for an hour" keeps Textus AI off. */
export const TEXTUS_AI_PAUSE_MS = 60 * 60 * 1000;

/** Textus AI's master switch and the ways to flip it. Turning it on or off
 *  clears a pause. `toggle` announces the new state, since nothing under the
 *  focus changes when the menu or shortcut flips it. */
export function useTextusAi() {
  const { t, settings, setSettings } = useSettings();
  const on = settings.textusAi;
  const set = (next: boolean) =>
    setSettings({ textusAi: next, textusAiResumeAt: null });
  return {
    on,
    set,
    pause: () => {
      setSettings({
        textusAi: false,
        textusAiResumeAt: Date.now() + TEXTUS_AI_PAUSE_MS,
      });
      announce(t.announceTextusAiOff);
    },
    toggle: () => {
      set(!on);
      announce(on ? t.announceTextusAiOff : t.announceTextusAiOn);
    },
  };
}

/** Ends a pause when its time comes, including one that ran out while Textus
 *  was closed. Mounted once, in the main window. */
export function useTextusAiResume() {
  const { settings, setSettings } = useSettings();
  const { textusAi, textusAiResumeAt } = settings;
  useEffect(() => {
    if (textusAi || textusAiResumeAt === null) return;
    const resume = () =>
      setSettings({ textusAi: true, textusAiResumeAt: null });
    const wait = textusAiResumeAt - Date.now();
    if (wait <= 0) {
      resume();
      return;
    }
    // A timer longer than 2^31 ms fires at once; a pause is an hour.
    const timer = window.setTimeout(resume, Math.min(wait, 2 ** 31 - 1));
    return () => window.clearTimeout(timer);
  }, [textusAi, textusAiResumeAt, setSettings]);
}

/**
 * Textus AI's button in the window bar: opens the AI panel, and its menu
 * pauses or turns Textus AI off. Only while Textus AI is on: the master
 * switch is in Settings, and a struck-through button in the corner for
 * something turned off earned its place less than the room it took.
 */
export function TextusAiButton({
  className,
  panelOpen,
  showPanel,
  shortcut,
  onTogglePanel,
}: {
  className: string;
  panelOpen: boolean;
  /** The AI panel can be opened: chat is on, or the tour needs it. */
  showPanel: boolean;
  /** The AI panel's shortcut, as shown in the tooltip. */
  shortcut: string;
  onTogglePanel: () => void;
}) {
  const { t } = useSettings();
  const ai = useTextusAi();
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  // Off, the switch is Settings'; on with chat turned off there is nothing
  // to open either.
  if (!ai.on || !showPanel) return null;

  const openMenu = (e: MouseEvent<HTMLButtonElement>, atPointer: boolean) => {
    e.preventDefault();
    const box = e.currentTarget.getBoundingClientRect();
    setMenu(
      atPointer
        ? { x: e.clientX, y: e.clientY }
        : { x: box.left, y: box.bottom + 2 },
    );
  };
  const tip = `${t.agentPanelTitle} (${shortcut}) · ${t.textusAiMenuHint}`;
  const items: (ContextMenuItem | "separator")[] = [
    // The panel has no close button of its own on the desktop: this button
    // opens and closes it, and its menu says so too.
    ...(panelOpen
      ? [
          { label: t.textusAiClosePanel, onSelect: onTogglePanel },
          "separator" as const,
        ]
      : []),
    { label: t.textusAiPause, onSelect: ai.pause },
    { label: t.textusAiTurnOff, onSelect: () => ai.toggle() },
  ];

  return (
    <>
      <Tooltip text={tip}>
        <button
          type="button"
          className={`${className}${panelOpen ? " window-bar-toggle-on" : ""}`}
          aria-pressed={panelOpen}
          aria-label={t.agentPanelTitle}
          aria-haspopup="menu"
          onClick={() => onTogglePanel()}
          onContextMenu={(e) => openMenu(e, e.button === 2)}
        >
          <AssistantIcon />
        </button>
      </Tooltip>
      {/* On <body>: the bar's status group takes no pointer events. */}
      {createPortal(
        <Presence show={menu !== null} exitMs={120}>
          {menu && (
            <ContextMenu
              x={menu.x}
              y={menu.y}
              title={t.agentPanelTitle}
              items={items}
              onClose={() => setMenu(null)}
            />
          )}
        </Presence>,
        document.body,
      )}
    </>
  );
}

/** What an AI surface shows in its place while Textus AI is off: that it
 *  is off, and the way to turn it back on. */
export function TextusAiOffNote({ className }: { className?: string }) {
  const { t } = useSettings();
  const { set } = useTextusAi();
  return (
    <div className={className ? `textus-ai-off ${className}` : "textus-ai-off"}>
      <p>{t.textusAiOff}</p>
      <button type="button" className="text-button" onClick={() => set(true)}>
        {t.textusAiTurnOn}
      </button>
    </div>
  );
}
