import type { JSX } from '@opentui/solid';
import type { Host } from '../host.ts';
import type { BackgroundShell } from '../shells.ts';
import type { SidebarTheme } from '../theme.ts';
import { OutputDialog } from './output-dialog.tsx';

export type OutputDialogs = {
  // Opens the output dialog of a shell. opencode removes an ended shell from its data, so the dialog keeps the folder.
  readonly open: (shell: Pick<BackgroundShell, 'shellID' | 'command'>, directory: string) => void;
  // Closes the output dialog. It does nothing when no output dialog is open, so the dialogs of opencode stay open.
  readonly close: () => void;
};

export function createOutputDialogs(
  host: Pick<Host, 'keymap'> & {
    readonly client: Pick<Host['client'], 'shell'>;
    readonly ui: Pick<Host['ui'], 'dialog'>;
  },
  theme: SidebarTheme,
): OutputDialogs {
  const { dialog } = host.ui;
  let isOpen = false;
  const close = (): void => {
    if (isOpen) {
      dialog.clear();
    }
  };
  return {
    open: ({ shellID, command }, directory) => {
      dialog.show(
        (): JSX.Element => (
          <OutputDialog
            host={host}
            shell={{ id: shellID, command, location: { directory } }}
            theme={theme}
            onClose={close}
          />
        ),
        () => {
          isOpen = false;
        },
      );
      // `show` first closes the previous dialog, which can be an output dialog.
      isOpen = true;
      dialog.set({ size: 'xlarge', centered: true });
    },
    close,
  };
}
