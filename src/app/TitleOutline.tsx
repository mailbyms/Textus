import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { useSettings } from "../prefs/SettingsContext";
import { Outline } from "../sidebar/Outline";
import { ChevronIcon } from "../ui/icons";
import { isDesktopApp } from "../platform/capabilities";
import { thisWindow } from "../platform/this-window";
import { scaledPx } from "../ui/chrome-scale";
import { clampLeft, GAP } from "../ui/placement";
import { trackDrag } from "../ui/pointer-drag";
import { quietFocus } from "../ui/quiet-focus";
import { Presence, usePresenceProps } from "../ui/usePresence";
import { useCloseOnOutsideClick } from "../utils/hooks/useCloseOnOutsideClick";
import { isImeKeydown } from "../utils/ime";
import "./TitleOutline.css";

interface TitleOutlineProps {
  title: string;
  content: string;
  tabId: string;
}

interface OutlinePlace {
  left: number;
  top: number;
  /** The filename's centre within the popover, in px. */
  origin: number;
}

/**
 * The filename is the outline's opener: clicking it opens the tree under the
 * title, as a menu hangs from the control that owns it. The tree stays the
 * sidebar's (Outline), so folding, jumping and the current heading match.
 */
export function TitleOutline({ title, content, tabId }: TitleOutlineProps) {
  const { t } = useSettings();
  const id = useId();
  const outline = useTitleOutline(tabId);
  return (
    <>
      <button
        ref={outline.triggerRef}
        type="button"
        className="window-bar-title-text"
        aria-haspopup="dialog"
        aria-expanded={outline.open}
        aria-controls={outline.open ? id : undefined}
        onClick={outline.toggle}
        onPointerDown={outline.startDrag}
      >
        <ChevronIcon className="window-bar-title-chevron" />
        <span className="window-bar-title-label">{title}</span>
      </button>
      <Presence show={outline.open} exitMs={120}>
        {outline.open && (
          <TitleOutlinePanel
            id={id}
            label={t.outlineTab}
            content={content}
            tabId={tabId}
            place={outline.place}
            panelRef={outline.panelRef}
            onClose={outline.close}
          />
        )}
      </Presence>
    </>
  );
}

function useTitleOutline(tabId: string) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<OutlinePlace | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // A pointer's click counts its repeats; a keyboard's Enter or Space is 0.
  const openedByPointer = useRef(false);
  const dismiss = useCallback(() => setOpen(false), []);
  const triggerRef = useCloseOnOutsideClick<HTMLButtonElement>(
    dismiss,
    true,
    open,
    "[data-title-outline]",
  );

  const close = useCallback(
    (restoreFocus = false) => {
      setOpen(false);
      if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
    },
    [triggerRef],
  );

  const toggle = useCallback((e: ReactMouseEvent<HTMLButtonElement>) => {
    openedByPointer.current = e.detail > 0;
    setOpen((was) => !was);
  }, []);

  // Under the filename, centred on it, clamped inside the window.
  const placePanel = useCallback(() => {
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!trigger || !panel) return;
    const rect = trigger.getBoundingClientRect();
    const width = panel.offsetWidth;
    if (!width) return;
    const left = clampLeft(rect.left + rect.width / 2 - width / 2, width);
    const top = rect.bottom + scaledPx(GAP);
    const origin = Math.max(
      0,
      Math.min(width, rect.left + rect.width / 2 - left),
    );
    setPlace((prev) =>
      prev && prev.left === left && prev.top === top && prev.origin === origin
        ? prev
        : { left, top, origin },
    );
  }, [triggerRef]);

  useLayoutEffect(() => {
    if (!open) return;
    placePanel();
    window.addEventListener("resize", placePanel);
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(placePanel);
    if (observer) {
      if (triggerRef.current) observer.observe(triggerRef.current);
      if (panelRef.current) observer.observe(panelRef.current);
    }
    return () => {
      window.removeEventListener("resize", placePanel);
      observer?.disconnect();
    };
  }, [open, placePanel, triggerRef]);

  // The keyboard lands in the tree: arrows fold and walk it, Enter jumps.
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    const row =
      panel.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]') ??
      panel.querySelector<HTMLElement>('[role="treeitem"]');
    const target = row ?? panel;
    target.focus({ preventScroll: true });
    // Opened by a click, the tree starts without its ring: WebKit draws one
    // on a script's focus regardless, and the ring is for the keyboard.
    return openedByPointer.current ? quietFocus(target) : undefined;
  }, [open]);

  // Leaving the window, entering zen, or another document puts it away.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const hide = () => setOpen(false);
    const watch = new MutationObserver(() => {
      if (root.classList.contains("zen")) hide();
    });
    watch.observe(root, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("blur", hide);
    return () => {
      watch.disconnect();
      window.removeEventListener("blur", hide);
    };
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [tabId]);

  // Dragging the filename still moves the window; a click opens the outline.
  const startDrag = useCallback((e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!isDesktopApp || e.pointerType !== "mouse" || e.button !== 0) return;
    trackDrag(e, {
      start: () => {
        setOpen(false);
        void thisWindow().startDragging();
      },
      move: () => {},
      end: () => {},
    });
  }, []);

  return { open, toggle, close, triggerRef, panelRef, place, startDrag };
}

function TitleOutlinePanel({
  id,
  label,
  content,
  tabId,
  place,
  panelRef,
  onClose,
}: {
  id: string;
  label: string;
  content: string;
  tabId: string;
  place: OutlinePlace | null;
  panelRef: RefObject<HTMLDivElement | null>;
  onClose: (restoreFocus?: boolean) => void;
}) {
  const presence = usePresenceProps(panelRef);
  const style = (
    place
      ? {
          left: place.left,
          top: place.top,
          "--transform-origin": `${place.origin}px 0px`,
        }
      : { left: -9999, top: -9999 }
  ) as CSSProperties;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Escape" || isImeKeydown(e)) return;
    e.preventDefault();
    e.stopPropagation();
    onClose(true);
  };

  return createPortal(
    <div
      {...presence}
      id={id}
      className="title-outline floating-surface"
      data-title-outline=""
      role="dialog"
      aria-label={label}
      tabIndex={-1}
      style={style}
      onKeyDown={onKeyDown}
    >
      <Outline
        content={content}
        tabId={tabId}
        onNavigate={() => onClose(true)}
      />
    </div>,
    document.body,
  );
}
