import { useEffect, useState } from "react";
import type { Strings } from "../../i18n/strings";
import { AboutDialog } from "./AboutDialog";

// Help › About Textus: asked for here, beside the window that shows it.
const listeners = new Set<(open: boolean) => void>();

/** Help › About Textus. */
export function openAbout(): void {
  for (const listener of listeners) listener(true);
}

/** The window's About dialog, kept mounted so it closes with its motion. */
export function AboutHost({ t }: { t: Strings }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const listener = (next: boolean) => setOpen(next);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return <AboutDialog t={t} open={open} onClose={() => setOpen(false)} />;
}
