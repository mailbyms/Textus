import {
  isDesktop,
  isIOSPlatform,
  isLinuxPlatform,
  isMacPlatform,
  isWindowsPlatform,
} from "./os";
import { readBoot } from "../storage/boot";

/**
 * What this build can do: the one place the desktop/iOS split is decided on
 * the frontend. Flags false on iOS stand for Rust APIs behind `#[cfg(desktop)]`.
 */

/** macOS, Windows or Linux - Rust's `cfg(desktop)`. */
export const isDesktopApp = isDesktop();
export const isIOSApp = isIOSPlatform();

/** More than one OS window, and windows as something the app manages
 *  (title, close, size, session restore). iOS has one fixed webview. */
export const canUseWindows = isDesktopApp;

/** A menu bar and everything that arrives through it. */
export const hasAppMenu = isDesktopApp;

/** The menu bar is the OS's own (macOS), so it gets UI-language labels sent. */
export const hasNativeMenuBar = isDesktopApp && isMacPlatform();

/** Windows 10/11 lets the user colour native title bars with the accent
 *  colour; the app can read that colour to follow it. macOS has no such
 *  setting - its title bars follow the appearance and take wallpaper tint,
 *  which the default bar already follows - and Linux desktops have no one
 *  place to ask. */
export const hasSystemTitleBarColor = isDesktopApp && isWindowsPlatform();

/** Desktops with no user-chosen title bar colour to follow (macOS tints the
 *  bar with the appearance and wallpaper, Linux desktops have no one place
 *  to ask) can pin the bar to a fixed dark colour instead. */
export const hasDarkTitleBar = isDesktopApp && !isWindowsPlatform();

/** Web page tabs as a native webview over the tab. GTK can't place a second
 *  webview, so Linux keeps the framed page. */
export const hasNativeWebPages = isDesktopApp && !isLinuxPlatform();

/** The Agent conversation popped out into its own OS window. */
export const canDetachChat = canUseWindows;

/** Toggling OS fullscreen (zen mode, View > Toggle Full Screen). */
export const canToggleFullscreen = isDesktopApp;

/** File > Export as PDF, through each desktop webview's PDF backend. */
export const canExportPdf = isDesktopApp;

/** Export through pandoc, an external process iOS can't spawn. */
export const canExportWithPandoc = isDesktopApp;

/** Showing a file or folder in Finder/Explorer/the file manager. */
export const canRevealInFileManager = isDesktopApp;

/** A picker for an image file on disk. iOS's Files picker gives files the
 *  image store can't read by path. */
export const canPickImageFile = isDesktopApp;

/** A folder picker: the dialog plugin's on desktop, Files' on iOS. */
export const canPickFolder = isDesktopApp || isIOSApp;

/** File > Open Folder. Not on iOS: a Files folder is a security-scoped URL
 *  the backend can't walk for the search. */
export const canOpenFolder = isDesktopApp;

/** Settings' "install the `textus` terminal command". */
export const canInstallCliCommand = isDesktopApp;

/** Moving a replaced picture's file to the Trash. */
export const canTrashFiles = isDesktopApp;

/** Settings' "Default Markdown editor". iOS has no default app to set. */
export const canSetDefaultEditor = isDesktopApp;

/** Textus AI at all: not on an iOS App Store download in mainland China,
 *  where it would need its own licence. Off, the master switch stays off
 *  (settings-normalise.ts) and the AI lessons, Settings page and chat
 *  history go with it. */
export const hasTextusAi = !readBoot()?.aiUnavailable;
