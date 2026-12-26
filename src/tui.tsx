import { Plugin, PluginContextProvider } from '@opencode/plugin/tui';
import type { JSX } from '@opentui/solid';
import { createMemo, createRenderEffect, createRoot, onCleanup, untrack } from 'solid-js';
import pkg from '../package.json' with { type: 'json' };
import { collectBackgroundData } from './background-data.ts';
import { createExternalPlugins } from './external/external-plugins.ts';
import type { RunGit } from './header/run-git.ts';
import { runGit } from './header/run-git.ts';
import type { Host, SlotClaim } from './host.ts';
import { trackSubagents } from './known-subagents.ts';
import { agentsPlugin } from './plugins/agents/agents.tsx';
import { builtinPlugins } from './plugins/builtin-plugins.ts';
import { readableTheme } from './readable-colors/readable-theme.ts';
import { releaseAll } from './release-all.ts';
import { PLUGIN_ID } from './rpc.ts';
import { createSessionFamily } from './session-family.ts';
import { addSettingsCommand } from './settings-view/settings-command.ts';
import { readSettingsKey } from './settings-view/settings-key.ts';
import { createSettingsView } from './settings-view/settings-view.tsx';
import type { RawOptions } from './settings/options.ts';
import { createSettings } from './settings/settings.ts';
import type { SidebarMode } from './settings/shared-settings.ts';
import { createOutputDialogs } from './shell-output/output-dialogs.tsx';
import type { FoldState } from './sidebar/fold-state.ts';
import { foldState } from './sidebar/fold-state.ts';
import { SessionSidebar } from './sidebar/session-sidebar.tsx';
import type { SidebarPluginProvider } from './sidebar/sidebar.tsx';
import { VersionsFooter } from './sidebar/versions.tsx';
import { createSubagentText } from './subagent-text.ts';
import type { ToastQueue } from './toast-queue.ts';
import { createToastQueue } from './toast-queue.ts';
import { TOAST_TITLE } from './toast.ts';
import { watchWork } from './work-events.ts';
import { createWorkToasts } from './work-toasts.ts';

type SidebarPath = 'sidebar.content' | 'sidebar.footer';
type SidebarRender = Extract<SlotClaim, { append: SidebarPath }>['render'];

// A replace claim hides the opencode sidebar items, the opencode directory row, and the prepend and append claims of
// other Plugins on the same path. An append claim keeps them.
function sidebarClaim(mode: SidebarMode, path: SidebarPath, render: SidebarRender): SlotClaim {
  return mode === 'replace' ? { replace: path, render } : { append: path, render };
}

// Shows a toast for the subagents and the shells while `isOn` gives true, until the returned function stops it. The tracking
// continues while `isOn` gives false, so the next end toast has the correct name and time.
function startWorkToasts(host: Host, queue: ToastQueue, isOn: () => boolean): () => void {
  const subagents = trackSubagents(host.data);
  const family = createSessionFamily(host, subagents);
  const textOf = createSubagentText(host.data.session, subagents, family);
  const toasts = createWorkToasts(host, { queue, family, isOn });
  return releaseAll([
    subagents.stop,
    watchWork(host.data, { family, textOf }, toasts.add),
    toasts.stop,
  ]);
}

// Claims the 2 sidebar slots until the returned function releases them.
function claimSidebar(
  slot: Host['ui']['slot'],
  mode: SidebarMode,
  renders: { readonly content: SidebarRender; readonly footer: SidebarRender },
): () => void {
  return releaseAll([
    slot(sidebarClaim(mode, 'sidebar.content', renders.content)),
    slot(sidebarClaim(mode, 'sidebar.footer', renders.footer)),
  ]);
}

// Runs `work` in the current Solid owner while `isOn` gives true. `work` gives the function that stops it.
function runWhile(isOn: () => boolean, work: () => () => void): void {
  // A change of a setting can give the same value again. The work then continues.
  const on = createMemo(isOn);
  createRenderEffect(() => {
    if (on()) {
      onCleanup(untrack(work));
    }
  });
}

// Starts this Plugin in the current Solid owner.
function startInOwner(host: Host, provider: SidebarPluginProvider, git: RunGit): void {
  const toasts = createToastQueue(host.ui.toast);
  const options: RawOptions = host.options;
  const warn = (message: string): void => {
    toasts.show({ variant: 'warning', title: TOAST_TITLE, message });
  };
  const external = createExternalPlugins(warn);
  const settings = createSettings({
    options,
    plugins: createMemo(() => [...builtinPlugins, ...external()]),
    storage: host.storage,
    toast: toasts,
    warn,
  });
  const settingsKey = readSettingsKey(options['settingsKey']);
  if (settingsKey.warning !== undefined) {
    warn(settingsKey.warning);
  }
  // Each part that draws gets its colors from these 2 themes, and not from the opencode theme.
  const sidebarTheme = readableTheme(
    () => host.theme,
    ({ background }) => background.raised.base,
  );
  const dialogTheme = readableTheme(
    () => host.theme.surface('dialog'),
    ({ background }) => background.base,
  );
  const versions = { opencode: host.app.version, statusSidebar: pkg.version };
  const startSidebar = (fold: FoldState, openSettings: () => void): (() => void) => {
    // It continues while the Sidebar is hidden, so it is not a part of the Sidebar.
    const background = collectBackgroundData(host);
    const dialogs = createOutputDialogs(host, dialogTheme);
    const renders = {
      content: (input: { readonly sessionID: string }): JSX.Element => (
        <SessionSidebar
          host={host}
          theme={sidebarTheme}
          sessionID={input.sessionID}
          background={background}
          dialogs={dialogs}
          settings={settings.read}
          fold={fold}
          provider={provider}
          git={git}
        />
      ),
      footer: (): JSX.Element => (
        <VersionsFooter versions={versions} theme={sidebarTheme} onOpenSettings={openSettings} />
      ),
    };
    const mode = createMemo(settings.read.sidebarMode);
    // A slot claim cannot change its kind, so each new mode needs new claims.
    createRenderEffect(() => {
      const current = mode();
      onCleanup(untrack(() => claimSidebar(host.ui.slot, current, renders)));
    });
    return releaseAll([background.stop, dialogs.close]);
  };
  // It continues while the Sidebar is off, so the clicks in memory stay.
  const fold = foldState(
    { data: host.data, storage: host.storage, ui: { toast: toasts } },
    settings.read.startStates,
  );
  const view = createSettingsView(host, dialogTheme, settings.edit);
  runWhile(settings.read.sidebar, () => startSidebar(fold, view.open));
  // Only the setting `toasts` controls the toasts. They also show with `sidebar` off.
  onCleanup(startWorkToasts(host, toasts, settings.read.own(agentsPlugin).toasts));
  onCleanup(toasts.stop);
  // It works also with `sidebar` off, so that the user can set `sidebar` to on again.
  addSettingsCommand(host.keymap, view, settingsKey.key);
  onCleanup(view.close);
}

// `provider` gives the Plugin Context to each Sidebar plugin. `git` runs the git commands of the Header.
export const start = (host: Host, provider: SidebarPluginProvider, git: RunGit): (() => void) =>
  createRoot((stop) => {
    startInOwner(host, provider, git);
    return stop;
  });

export default Plugin.define({
  id: PLUGIN_ID,
  setup: (context) =>
    start(
      context,
      (props): JSX.Element => (
        <PluginContextProvider value={context}>{props.children}</PluginContextProvider>
      ),
      runGit,
    ),
});
