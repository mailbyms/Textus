import { useEffect, useState } from "react";
import { appVersion } from "../../platform/app-info";
import type { Strings } from "../../i18n/strings";
import appIcon from "../../../src-tauri/icons/128x128@2x.png";
import "./about.css";

/** Help › About Textus: the app and its version, nothing else. */
export function AboutContent({ t }: { t: Strings }) {
  const [version, setVersion] = useState("");

  useEffect(() => {
    appVersion()
      .then(setVersion)
      .catch(() => setVersion(""));
  }, []);

  return (
    <div className="about">
      <img className="about-icon" src={appIcon} alt="" />
      <div className="about-name">Textus</div>
      <div className="about-version">
        {version ? t.aboutVersion.replace("{version}", version) : " "}
      </div>
    </div>
  );
}
