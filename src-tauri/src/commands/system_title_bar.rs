//! The colour Windows paints on native window title bars, so Settings ›
//! Editor & Appearance can make the app's own title bar follow it.
//!
//! Windows 10/11 draw title bars in the accent colour only while "Show
//! accent color on title bars and window borders" is on, which is
//! `ColorPrevalence` = 1 under HKCU\Software\Microsoft\Windows\DWM;
//! `AccentColor` there is 0xAABBGGRR. Nothing is read on other desktops:
//! macOS title bars take the appearance and a wallpaper tint instead of a
//! user-chosen colour.

/// The system title bar colour as `#rrggbb`, or None when Windows isn't
/// colouring title bars with the accent (or this isn't Windows desktop).
pub fn title_bar_color() -> Option<String> {
    platform::title_bar_color()
}

/// `#rrggbb` from the 0xAABBGGRR DWORD the DWM key stores.
#[cfg(any(windows, test))]
fn color_from_abgr(value: u32) -> String {
    let r = value & 0xff;
    let g = (value >> 8) & 0xff;
    let b = (value >> 16) & 0xff;
    format!("#{r:02x}{g:02x}{b:02x}")
}

/// The title bar colour from the two DWM values: only while title bars use
/// the accent colour (`ColorPrevalence` = 1).
#[cfg(any(windows, test))]
fn resolve(prevalence: Option<u32>, accent: Option<u32>) -> Option<String> {
    if prevalence == Some(1) {
        accent.map(color_from_abgr)
    } else {
        None
    }
}

/// The command: the colour the title bar should take, or null to keep the
/// theme's own bar.
#[tauri::command]
#[cfg_attr(test, specta::specta)]
pub fn system_title_bar_color() -> Option<String> {
    title_bar_color()
}

#[cfg(windows)]
mod platform {
    use super::resolve;

    pub fn title_bar_color() -> Option<String> {
        let key = windows_registry::CURRENT_USER
            .open(r"Software\Microsoft\Windows\DWM")
            .ok()?;
        resolve(
            key.get_u32("ColorPrevalence").ok(),
            key.get_u32("AccentColor").ok(),
        )
    }
}

#[cfg(not(windows))]
mod platform {
    pub fn title_bar_color() -> Option<String> {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_dwm_accent_dword_as_rgb() {
        // 0x00C3B700 is R=0x00, G=0xB7, B=0xC3.
        assert_eq!(color_from_abgr(0x00c3_b700), "#00b7c3");
        assert_eq!(color_from_abgr(0xffd7_7843), "#4378d7");
    }

    #[test]
    fn follows_the_accent_only_while_title_bars_use_it() {
        assert_eq!(resolve(Some(1), Some(0xff00_78d7)), Some("#d77800".into()));
        assert_eq!(resolve(Some(0), Some(0xff00_78d7)), None);
        assert_eq!(resolve(None, Some(0xff00_78d7)), None);
        assert_eq!(resolve(Some(1), None), None);
    }
}
