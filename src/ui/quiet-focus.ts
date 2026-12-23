/** Keeps the ring off an element focused by script, as a surface opened by a
 *  click starts: WebKit counts that focus as visible, so the first row of a
 *  menu would show one before any key was pressed. The first key brings it
 *  back. Returns the undo, for the caller's cleanup. */
export function quietFocus(target: HTMLElement): () => void {
  const speak = () => target.removeAttribute("data-quiet-focus");
  target.setAttribute("data-quiet-focus", "");
  window.addEventListener("keydown", speak, { capture: true, once: true });
  target.addEventListener("blur", speak, { once: true });
  return () => {
    window.removeEventListener("keydown", speak, { capture: true });
    target.removeEventListener("blur", speak);
    speak();
  };
}
