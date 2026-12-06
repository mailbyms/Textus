### Improved

- Shows one document at a time: opening a file, dropping one in, following a link or opening a plugin's view takes the place of the document on screen, and text you haven't saved is kept as a draft first. The tab bar, dragging tabs between windows and split panes are gone.
- Keeps the sidebar to the outline and plugins' panels, without the file tree, its search or dragging files between folders. The window's folder still opens, is remembered, and drives links, `[[` completion and Textus AI's project.

### Fixed

- Saves the text a plugin changed through `onWillSave` exactly as the editor shows it, and no longer leaves the document marked as unsaved after such a save.
