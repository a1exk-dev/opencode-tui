import type { RGBA } from '@opentui/core';
import type { MouseButton } from '@opentui/core/testing';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { settleWrites } from './fakes.ts';
import type { Screen } from './open-sidebar.tsx';
import { openSidebar } from './open-sidebar.tsx';
import { dialogTheme } from './render.ts';

type Input = NonNullable<Parameters<typeof fakeHost>[0]>;
type Terminal = { readonly width: number; readonly height: number };

// The Sidebar has 42 columns, and the dialog has space next to it.
const TERMINAL: Terminal = { width: 160, height: 40 };

// The columns at the left of the content of the dialog.
const PADDING = 2;

// The text before the label of a row: the sign `›`, and the eye in the level `Plugins`.
const ROW = /^› (?:[\uF06E\uF070] )?(?<label>\S.*?) {2}/u;

export type StartedPlugin = Screen & {
  readonly fake: ReturnType<typeof fakeHost>;
  // Presses a key and lets the write of the setting end.
  readonly press: (key: string) => Promise<void>;
};

// The title row of the open dialog. It gives undefined with no open dialog.
export const titleOf = async ({ dialog }: Pick<Screen, 'dialog'>): Promise<string | undefined> =>
  (await dialog.frame())?.[1];

// Starts the Plugin with no open dialog.
export async function startPlugin(
  input: Input = {},
  terminal: Terminal = TERMINAL,
): Promise<StartedPlugin> {
  const fake = fakeHost(input);
  const screen = await openSidebar(fake, fakeGit().git, { width: 42, terminal });
  return {
    ...screen,
    fake,
    press: async (key) => {
      fake.dialogs.press(key);
      await settleWrites();
    },
  };
}

export type OpenedView = StartedPlugin & {
  // Gives the rows of the settings view that have text. It throws when no dialog is open.
  readonly rows: () => Promise<ReadonlyArray<string>>;
  // The label of the selected row. Only this row has the row background.
  readonly selectedRow: () => Promise<string | undefined>;
  // Clicks on the text in the row that has `label`.
  readonly clickOn: (label: string, text?: string, button?: MouseButton) => Promise<void>;
  // Moves the pointer to the row that has `label`.
  readonly pointAt: (label: string) => Promise<void>;
  // The color of the text in the row that has `label`.
  readonly colorOf: (label: string, text?: string) => Promise<RGBA | undefined>;
};

// The names of the open levels.
export const levelsOf = async ({ rows }: OpenedView): Promise<string | undefined> =>
  (await rows())[0]?.replace(/ +esc$/u, '');

// The rows of the list, with 1 space for each gap and without the signs `▲` and `▼` of the selected row.
export const listOf = async ({ rows }: OpenedView): Promise<ReadonlyArray<string>> =>
  (await rows())
    .filter((row) => row.startsWith('› '))
    .map((row) => row.replace('▲ ▼', '').replaceAll(/ +/gu, ' '));

// The help text and the text about the reset: the rows between the list and the last rule.
export const helpOf = async ({ rows }: OpenedView): Promise<ReadonlyArray<string>> => {
  const all = await rows();
  const start = all.findLastIndex((row) => row.startsWith('› ')) + 1;
  return all.slice(start, all.lastIndexOf('─'.repeat(all[1]?.length ?? 0)));
};

// Starts the Plugin and opens the settings view.
export async function openSettingsView(input?: Input, terminal?: Terminal): Promise<OpenedView> {
  const plugin = await startPlugin(input, terminal);
  plugin.fake.dialogs.runSlash('status-sidebar');
  const frame = async (): Promise<ReadonlyArray<string>> => {
    const rows = await plugin.dialog.frame();
    if (rows === undefined) {
      throw new Error('No dialog is open.');
    }
    return rows;
  };
  const find = async (label: string, text: string): Promise<readonly [number, number]> => {
    const rows = await frame();
    const y = rows.findIndex((row) => row.includes(label));
    const x = rows[y]?.lastIndexOf(text) ?? -1;
    if (x === -1) {
      throw new Error(`The settings view does not show ${text} in the row ${label}.`);
    }
    return [x + PADDING, y];
  };
  return {
    ...plugin,
    rows: async () => (await frame()).filter((row) => row !== ''),
    selectedRow: async () => {
      const labels = (await frame()).map((row, y) => ({
        y,
        x: row.search(/[^›\s\uF06E\uF070]/u) + PADDING,
        label: ROW.exec(row)?.groups?.['label'],
      }));
      return labels.find(
        ({ x, y, label }) =>
          label !== undefined && plugin.dialog.bg(y, x)?.equals(dialogTheme.rowBackground),
      )?.label;
    },
    clickOn: async (label, text = label, button = undefined) => {
      await plugin.dialog.click(...(await find(label, text)), button);
      await settleWrites();
    },
    pointAt: async (label) => {
      await plugin.dialog.point(...(await find(label, label)));
    },
    colorOf: async (label, text = label) => {
      const [x, y] = await find(label, text);
      return plugin.dialog.fg(y, x);
    },
  };
}
