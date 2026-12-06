/** A file's full path to the clipboard: File > Copy Path. */
export function copyPath(path: string): void {
  void navigator.clipboard.writeText(path).catch(() => {});
}
