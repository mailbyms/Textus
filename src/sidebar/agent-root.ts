/**
 * The AI's project folder once a folder is opened, or null to leave it. It
 * follows the opened folder unless the user chose one for the AI.
 */
export function agentRootOnOpen(
  current: string,
  fromFolder: string,
  opened: string,
): string | null {
  if (current === opened) return null;
  return current === "" || current === fromFolder ? opened : null;
}

/** The same on Close Folder: back to "" if this folder set the AI's
 *  folder, else null to leave it. */
export function agentRootOnClose(
  current: string,
  fromFolder: string,
  closed: string,
): string | null {
  return current !== "" && current === fromFolder && closed === fromFolder
    ? ""
    : null;
}
