import type { Strings } from "../../i18n/strings";
import { usePresence } from "../../ui/usePresence";
import { useModalDialog } from "../../ui/useModalDialog";
import { AboutContent } from "./AboutContent";

/** Help › About Textus: the app and its version, in the window's own
 *  dialog. */
export function AboutDialog({
  t,
  open,
  onClose,
}: {
  t: Strings;
  open: boolean;
  onClose: () => void;
}) {
  const presence = usePresence(open, { exitMs: 150 });
  const dialog = useModalDialog(onClose, open, ".about-close");
  if (!presence.mounted) return null;
  return (
    <div
      ref={presence.ref}
      data-state={presence.state}
      inert={presence.state === "closing" || undefined}
      className="close-prompt-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="close-prompt app-dialog about-dialog"
        {...dialog}
        role="dialog"
        aria-modal="true"
        aria-label={t.aboutTextus}
      >
        <AboutContent t={t} />
        <div className="close-prompt-buttons">
          <button className="about-close" onClick={onClose}>
            {t.windowClose}
          </button>
        </div>
      </div>
    </div>
  );
}
