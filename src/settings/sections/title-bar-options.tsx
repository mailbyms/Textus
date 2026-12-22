import type { Strings } from "../../i18n/strings";
import {
  hasDarkTitleBar,
  hasSystemTitleBarColor,
} from "../../platform/capabilities";
import type { Settings } from "../../prefs/settings-types";
import { ToggleRow } from "./controls";

/**
 * The three title bar looks: theme (neither toggle), frosted, and a solid
 * bar - the system's accent on Windows, fixed dark where there is none.
 * Choosing one clears the others, so only one can be on.
 */
export function TitleBarOptions({
  settings,
  setSettings,
  t,
}: {
  settings: Settings;
  setSettings: (patch: Partial<Settings>) => void;
  t: Strings;
}) {
  const solid =
    (hasSystemTitleBarColor && settings.followSystemTitleBarColor) ||
    (hasDarkTitleBar && settings.darkTitleBar);
  return (
    <>
      <ToggleRow
        label={t.frostedTitleBarLabel}
        help={t.frostedTitleBarHelp}
        checked={settings.frostedTitleBar && !solid}
        onChange={(on) =>
          setSettings(
            on
              ? {
                  frostedTitleBar: true,
                  followSystemTitleBarColor: false,
                  darkTitleBar: false,
                }
              : { frostedTitleBar: false },
          )
        }
      />

      {hasSystemTitleBarColor && (
        <ToggleRow
          label={t.systemTitleBarLabel}
          help={t.systemTitleBarHelp}
          checked={settings.followSystemTitleBarColor}
          onChange={(on) =>
            setSettings(
              on
                ? {
                    followSystemTitleBarColor: true,
                    frostedTitleBar: false,
                    darkTitleBar: false,
                  }
                : { followSystemTitleBarColor: false },
            )
          }
        />
      )}

      {hasDarkTitleBar && (
        <ToggleRow
          label={t.darkTitleBarLabel}
          help={t.darkTitleBarHelp}
          checked={settings.darkTitleBar}
          onChange={(on) =>
            setSettings(
              on
                ? {
                    darkTitleBar: true,
                    frostedTitleBar: false,
                    followSystemTitleBarColor: false,
                  }
                : { darkTitleBar: false },
            )
          }
        />
      )}
    </>
  );
}
