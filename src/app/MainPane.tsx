import { Suspense, type ReactNode } from "react";
import { useKeptLoaded } from "../utils/kept-loaded";
import { EditorPane } from "../document-view/EditorPane";
import { lazyModule } from "../lazy/lazy-module";
import { lazyComponent } from "../lazy/lazy-component";
import { DocSourceEditor } from "../editor/modes/lazy-doc-source-editor";
import { showsStartPage, tabTitle, type DocTab } from "../document/doc-tabs";
import { tabReadOnly } from "../document/read-only";
import type { Strings } from "../i18n/strings";
import type { TourAi } from "../utils/events";
import type { AgentMode } from "../prefs/SettingsContext";
import {
  PluginListPane,
  PluginTabPane,
  WebPagePane,
} from "../plugins/views/plugin-views";
import { withPluginBlocks } from "../document-view/plugins/plugin-code-blocks";

// Its Markdown renderer loads when the start page first shows, not with
// the window.
const StartPage = lazyComponent(
  lazyModule("start-page", () => import("./StartPage")),
  (m) => m.StartPage,
);
// Source and preview side by side is an editor mode, not a second document.
const SplitView = lazyComponent(
  lazyModule("split-view", () => import("../editor/modes/SplitView")),
  (m) => m.SplitView,
);

/** A plugin view stays mounted only while it is the window's document. */
function KeptWhileShown({ children }: { children: ReactNode }) {
  return useKeptLoaded("plugin-view", true) ? children : null;
}

/**
 * The document column. One window shows one document: no tab bar, no split
 * panes, no hidden documents kept alive behind a strip.
 */
export function MainPane({
  tab,
  onChange,
  typewriter,
  tour,
  t,
}: {
  tab: DocTab;
  onChange: (tabId: string, markdown: string) => void;
  typewriter: boolean;
  /** The tour's practice document and the AI panel mode its lesson needs. */
  tour: { tabId: string; ai: TourAi; mode: AgentMode | null } | null;
  t: Strings;
}) {
  return (
    <main className="main-pane">
      <div
        data-active-tab="true"
        data-tab-id={tab.id}
        data-tab-path={tab.path ?? ""}
        className="document-slot"
      >
        {tab.view?.kind === "web" && tab.view.resource ? (
          <WebPagePane tabId={tab.id} url={tab.view.resource} t={t} />
        ) : tab.view?.kind === "list" ? (
          <KeptWhileShown>
            <PluginListPane
              plugin={tab.view.plugin}
              view={tab.view.view}
              className="plugin-list-tab"
            />
          </KeptWhileShown>
        ) : tab.view && tab.view.kind !== "web" ? (
          <KeptWhileShown>
            <PluginTabPane
              tabId={tab.id}
              plugin={tab.view.plugin}
              view={tab.view.view}
              kind={tab.view.kind}
              resource={tab.view.resource}
              state={tab.view.state}
              target={tab.view.target}
            />
          </KeptWhileShown>
        ) : showsStartPage(tab) ? (
          <Suspense fallback={null}>
            <StartPage t={t} />
          </Suspense>
        ) : tab.sourceMode && tab.splitView ? (
          <Suspense fallback={null}>
            <SplitView
              content={tab.content}
              filePath={tab.path}
              typewriter={typewriter}
              onChange={(markdown) => onChange(tab.id, markdown)}
              readOnly={tabReadOnly(tab)}
              previewExtras={withPluginBlocks}
            />
          </Suspense>
        ) : tab.sourceMode ? (
          <Suspense fallback={null}>
            <DocSourceEditor
              value={tab.content}
              docPath={tab.path}
              typewriter={typewriter}
              onChange={(markdown) => onChange(tab.id, markdown)}
              readOnly={tabReadOnly(tab)}
            />
          </Suspense>
        ) : (
          <EditorPane
            key={`${tab.id}-${tab.reloadKey}`}
            tabId={tab.id}
            filePath={tab.path}
            docTitle={tabTitle(tab, t)}
            initialValue={tab.content}
            onChange={onChange}
            isActive
            tour={tour && tab.id === tour.tabId ? tour.ai : null}
            tourMode={tour && tab.id === tour.tabId ? tour.mode : null}
            readOnly={tabReadOnly(tab)}
          />
        )}
      </div>
    </main>
  );
}
