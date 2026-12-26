import type { JSX } from '@opentui/solid';
import type { Host } from '../host.ts';
import type { ReadableTheme } from '../readable-colors/readable-theme.ts';
import type { SettingsEditor } from '../settings/settings.ts';
import { SettingsDialog } from './settings-dialog.tsx';

export type SettingsView = {
  // Opens the settings view at the top level. It replaces an open dialog.
  readonly open: () => void;
  // Closes the settings view. It does nothing when no settings view is open, so a different dialog stays open.
  readonly close: () => void;
  readonly isOpen: () => boolean;
};

export function createSettingsView(
  host: {
    readonly keymap: Pick<Host['keymap'], 'layer'>;
    readonly ui: Pick<Host['ui'], 'dialog'>;
  },
  theme: ReadableTheme,
  edit: SettingsEditor,
): SettingsView {
  const { dialog } = host.ui;
  let isOpen = false;
  const close = (): void => {
    if (isOpen) {
      dialog.clear();
    }
  };
  return {
    open: () => {
      dialog.show(
        (): JSX.Element => (
          <SettingsDialog keymap={host.keymap} theme={theme} edit={edit} onClose={close} />
        ),
        () => {
          isOpen = false;
        },
      );
      // `show` first closes the previous dialog, which can be a settings view.
      isOpen = true;
      dialog.set({ size: 'medium', centered: true });
    },
    close,
    isOpen: () => isOpen,
  };
}
