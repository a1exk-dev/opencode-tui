import { afterEach, describe, expect, test } from 'vitest';
import type { RawOptions } from '../src/settings/options.ts';
import type { OpenedView } from './open-settings-view.tsx';
import { helpOf, openSettingsView } from './open-settings-view.tsx';
import { dialogTheme } from './render.ts';

const ACCENT = dialogTheme.hue.accent[500];
const APPEND = { sidebarMode: 'append' };

let view: OpenedView | undefined;
afterEach(() => {
  view?.destroy();
  view = undefined;
});

async function opened(...input: Parameters<typeof openSettingsView>): Promise<OpenedView> {
  view = await openSettingsView(...input);
  return view;
}

// `Sidebar` is the third row.
async function openedAtSidebar(...input: Parameters<typeof openSettingsView>): Promise<OpenedView> {
  const screen = await opened(...input);
  await screen.press('down');
  await screen.press('down');
  return screen;
}

// Gives a row of a setting, with 1 space for each gap.
const rowOf = async ({ rows }: OpenedView, label: string): Promise<string | undefined> =>
  (await rows())
    .find((row) => new RegExp(`^› ${label} {2}`, 'u').test(row))
    ?.replaceAll(/ +/gu, ' ');

const placements = ({ fake }: OpenedView): ReadonlyArray<string> =>
  fake.claims
    .filter(fake.draws)
    .flatMap((claim) => Object.keys(claim).filter((key) => key !== 'render'));

test('the top level shows its rows, the help text, and the keys', async () => {
  const { rows } = await openedAtSidebar();
  expect(await rows()).toEqual([
    `Status sidebar settings${'esc'.padStart(33)}`,
    '═'.repeat(56),
    `› Sidebar plugins${'6/6 ›'.padStart(39)}`,
    `› Sequence${'default ›'.padStart(46)}`,
    `› Sidebar${'‹ on ›'.padStart(47)}`,
    // The space for the sign `›` stays, so the values are in 1 column.
    `› Sidebar mode${'replace'.padStart(40)}`,
    `› Reset all${'0 changed'.padStart(45)}`,
    'Shows the Sidebar of this Plugin.',
    '─'.repeat(56),
    '↑↓ select  enter/←→ open/change  r reset  esc close',
  ]);
});

test('the colors come from the dialog surface of the theme', async () => {
  const screen = await openedAtSidebar();
  expect(await screen.colorOf('Status sidebar settings')).toEqual(dialogTheme.text.base);
  expect(await screen.colorOf('Status sidebar settings', 'esc')).toEqual(dialogTheme.text.muted);
  expect(await screen.colorOf('› Sidebar  ', 'Sidebar')).toEqual(dialogTheme.text.base);
  expect(await screen.colorOf('› Sidebar  ', 'on')).toEqual(dialogTheme.text.feedback.success.base);
  expect(await screen.colorOf('Sidebar mode')).toEqual(dialogTheme.text.base);
  expect(await screen.colorOf('Sidebar mode', 'replace')).toEqual(dialogTheme.text.base);
  await screen.press('return');
  expect(await screen.colorOf('› Sidebar  ', 'off')).toEqual(dialogTheme.text.faint);
});

test('only the selected row has the row background, and its sign has the main text color', async () => {
  const screen = await openedAtSidebar();
  // The first and the last column of the content of the dialog. The list starts in row 5, below the title row and the rule.
  const highlighted = async (): Promise<ReadonlyArray<number>> => {
    const rows = (await screen.dialog.frame()) ?? [];
    return [...rows.keys()].filter((y) =>
      [2, 57].every((x) => screen.dialog.bg(y, x)?.equals(dialogTheme.rowBackground)),
    );
  };
  const signs = (): ReadonlyArray<unknown> => [7, 8].map((y) => screen.dialog.fg(y, 2));
  const { base, faint } = dialogTheme.text;
  expect(await highlighted()).toEqual([7]);
  expect(signs()).toEqual([base, faint]);
  await screen.pointAt('Sidebar mode');
  expect(await highlighted()).toEqual([8]);
  expect(signs()).toEqual([faint, base]);
});

describe('the keys', () => {
  test('↑ and ↓ select a row, and the first row follows the last row', async () => {
    const screen = await opened();
    const visited: Array<readonly [string | undefined, ...ReadonlyArray<string>]> = [];
    for (let index = 0; index < 5; index += 1) {
      visited.push([await screen.selectedRow(), ...(await helpOf(screen))]);
      await screen.press('down');
    }
    expect(visited).toEqual([
      ['Sidebar plugins', 'On and off, the sequence, and the settings of each one.'],
      ['Sequence', 'k and j in the list move a Sidebar plugin.'],
      ['Sidebar', 'Shows the Sidebar of this Plugin.'],
      ['Sidebar mode', 'append keeps the opencode sidebar items.'],
      ['Reset all', 'Deletes all saved settings. cli.json does not change.'],
    ]);
    expect(await screen.selectedRow()).toBe('Sidebar plugins');
    await screen.press('up');
    expect(await screen.selectedRow()).toBe('Reset all');
  });

  test.each(['return', 'space', 'right', 'left'])(
    '%s changes the selected setting, and the Sidebar changes at once',
    async (key) => {
      const screen = await openedAtSidebar();
      await screen.press('down');
      expect(placements(screen)).toEqual(['replace', 'replace']);
      await screen.press(key);
      expect(await rowOf(screen, 'Sidebar mode')).toBe('› Sidebar mode • ‹ append ›');
      expect(placements(screen)).toEqual(['append', 'append']);
      await screen.press(key);
      expect(await rowOf(screen, 'Sidebar mode')).toBe('› Sidebar mode ‹ replace ›');
    },
  );

  test('r resets only the selected setting', async () => {
    const screen = await openedAtSidebar({ settings: { ...APPEND, sidebar: false } });
    await screen.press('down');
    await screen.press('r');
    expect(await rowOf(screen, 'Sidebar mode')).toBe('› Sidebar mode ‹ replace ›');
    expect(await rowOf(screen, 'Sidebar')).toBe('› Sidebar • off');
  });

  test('esc closes the dialog at the top level', async () => {
    const screen = await opened();
    await screen.press('escape');
    expect(await screen.dialog.frame()).toBeUndefined();
  });
});

describe('the mouse', () => {
  test('the pointer selects a row', async () => {
    const screen = await opened();
    await screen.pointAt('Sidebar mode');
    expect(await screen.selectedRow()).toBe('Sidebar mode');
  });

  test.each(['Sidebar mode', 'replace'])('a click on %s does the same as enter', async (text) => {
    const screen = await opened();
    await screen.clickOn('Sidebar mode', text);
    expect(await rowOf(screen, 'Sidebar mode')).toBe('› Sidebar mode • ‹ append ›');
  });

  test.each(['‹', '›'])('a click on %s changes the value 1 time', async (sign) => {
    const screen = await opened();
    await screen.pointAt('Sidebar mode');
    await screen.clickOn('Sidebar mode', sign);
    expect(await rowOf(screen, 'Sidebar mode')).toBe('› Sidebar mode • ‹ append ›');
  });

  test('a click with the right button changes nothing', async () => {
    const screen = await opened();
    await screen.clickOn('Sidebar mode', 'replace', 2);
    expect(placements(screen)).toEqual(['replace', 'replace']);
  });

  test('a click on esc closes the dialog', async () => {
    const screen = await opened();
    await screen.clickOn('Status sidebar settings', 'esc');
    expect(await screen.dialog.frame()).toBeUndefined();
  });
});

describe('a changed setting', () => {
  test('has the mark, and the help tells the default', async () => {
    const screen = await openedAtSidebar({ settings: APPEND });
    expect(await rowOf(screen, 'Sidebar mode')).toBe('› Sidebar mode • append');
    expect(await screen.colorOf('Sidebar mode', '•')).toEqual(ACCENT);
    expect(await helpOf(screen)).toEqual(['Shows the Sidebar of this Plugin.']);
    await screen.press('down');
    expect(await helpOf(screen)).toEqual([
      'append keeps the opencode sidebar items.',
      '• changed, reset: replace (default)',
    ]);
    // On the row background, the mark has the main text color. The note is not a part of the row.
    expect(await screen.colorOf('Sidebar mode', '•')).toEqual(dialogTheme.text.base);
    expect(await screen.colorOf('• changed, reset', 'changed')).toEqual(ACCENT);
  });

  test('has the value of cli.json as the reset value', async () => {
    const screen = await openedAtSidebar({
      options: { sidebar: false },
      settings: { sidebar: true },
    });
    expect(await helpOf(screen)).toEqual([
      'Shows the Sidebar of this Plugin.',
      '• changed, reset: off (cli.json)',
    ]);
    await screen.press('r');
    expect(await rowOf(screen, 'Sidebar')).toBe('› Sidebar ‹ off ›');
    expect(await helpOf(screen)).toEqual(['Shows the Sidebar of this Plugin.']);
  });
});

test('a change of Sidebar to off removes the Sidebar and keeps the dialog open', async () => {
  const screen = await openedAtSidebar();
  expect((await screen.frame()).join('\n')).toContain('Context:');
  await screen.press('return');
  expect((await screen.frame()).join('\n')).not.toContain('Context:');
  expect(await rowOf(screen, 'Sidebar')).toBe('› Sidebar • ‹ off ›');
  await screen.press('return');
  expect(placements(screen)).toEqual(['replace', 'replace']);
});

describe('Sequence', () => {
  const ORDER = { order: ['mcp', 'todo'] };

  test('enter opens the level Plugins, and esc then selects Sequence again', async () => {
    const screen = await opened();
    await screen.press('down');
    await screen.press('return');
    expect((await screen.rows())[0]).toMatch(/^Status sidebar settings › Plugins +esc$/u);
    await screen.press('j');
    await screen.press('escape');
    expect(await screen.selectedRow()).toBe('Sequence');
    expect(await rowOf(screen, 'Sequence')).toBe('› Sequence • changed ›');
  });

  test.each([
    ['the default sequence', {}],
    ['the sequence of cli.json', { order: ['todo'] }],
  ])('shows changed, and r gives %s', async (name, options) => {
    const settings = { ...ORDER, sidebarMode: 'append' };
    const screen = await opened({ options, settings });
    await screen.press('down');
    expect(await rowOf(screen, 'Sequence')).toBe('› Sequence • changed ›');
    expect((await helpOf(screen))[1]).toBe(`• changed, reset: ${name}`);
    await screen.press('r');
    expect(await rowOf(screen, 'Sequence')).toBe('› Sequence default ›');
    expect(await helpOf(screen)).toHaveLength(1);
    expect(await rowOf(screen, 'Reset all')).toBe('› Reset all 1 changed');
  });
});

describe('Reset all', () => {
  const SETTINGS = { sidebarMode: 'append', order: ['mcp'], 'plugins.later.size': 9 };
  const COUNT = '› Reset all 3 changed';
  const QUESTION = '› Reset all enter: reset 3, esc: cancel';

  async function openedAtReset(settings: RawOptions = SETTINGS): Promise<OpenedView> {
    const screen = await opened({ settings });
    await screen.press('up');
    return screen;
  }

  test('asks with the first enter and resets with the second enter', async () => {
    const screen = await openedAtReset();
    expect(await rowOf(screen, 'Reset all')).toBe(COUNT);
    await screen.press('return');
    expect(await rowOf(screen, 'Reset all')).toBe(QUESTION);
    expect(await rowOf(screen, 'Sidebar mode')).toBe('› Sidebar mode • append');
    await screen.press('return');
    expect(await rowOf(screen, 'Reset all')).toBe('› Reset all 0 changed');
    expect(await rowOf(screen, 'Sidebar mode')).toBe('› Sidebar mode replace');
    expect(await rowOf(screen, 'Sequence')).toBe('› Sequence default ›');
    expect(placements(screen)).toEqual(['replace', 'replace']);
  });

  test('does not ask again with an enter before the end of the write', async () => {
    const screen = await openedAtReset();
    await screen.press('return');
    screen.fake.dialogs.press('return');
    await screen.press('return');
    expect(await rowOf(screen, 'Reset all')).toBe('› Reset all 0 changed');
    await screen.press('escape');
    expect(await screen.dialog.frame()).toBeUndefined();
  });

  test('2 clicks do the same as 2 enters', async () => {
    const screen = await openedAtReset();
    await screen.clickOn('Reset all');
    expect(await rowOf(screen, 'Reset all')).toBe(QUESTION);
    await screen.clickOn('Reset all', 'enter: reset 3');
    expect(await rowOf(screen, 'Reset all')).toBe('› Reset all 0 changed');
  });

  test('esc cancels, and the next esc closes the dialog', async () => {
    const screen = await openedAtReset();
    await screen.press('return');
    await screen.press('escape');
    expect(await rowOf(screen, 'Reset all')).toBe(COUNT);
    expect(await screen.selectedRow()).toBe('Reset all');
    await screen.press('return');
    expect(await rowOf(screen, 'Reset all')).toBe(QUESTION);
    await screen.press('escape');
    await screen.press('escape');
    expect(await screen.dialog.frame()).toBeUndefined();
  });

  test.each<[string, (screen: OpenedView) => Promise<void>]>([
    ['a key', async ({ press }) => press('up')],
    ['the pointer', async ({ pointAt }) => pointAt('Sidebar mode')],
  ])('a move to a different row with %s cancels', async (_way, move) => {
    const screen = await openedAtReset();
    await screen.press('return');
    // The pointer on the same row does not cancel.
    await screen.pointAt('Reset all');
    expect(await rowOf(screen, 'Reset all')).toBe(QUESTION);
    await move(screen);
    expect(await rowOf(screen, 'Reset all')).toBe(COUNT);
  });

  test('does nothing with no changed setting', async () => {
    const screen = await openedAtReset({});
    await screen.press('return');
    expect(await rowOf(screen, 'Reset all')).toBe('› Reset all 0 changed');
    await screen.press('escape');
    expect(await screen.dialog.frame()).toBeUndefined();
  });

  test('keeps the saved fold state', async () => {
    const screen = await openedAtReset({ order: ['mcp'] });
    const isFolded = async (): Promise<boolean> =>
      (await screen.frame()).some((row) => /▶\uFE0E? Context/u.test(row));
    const y = (await screen.frame()).findIndex((row) => row.includes('▼ Context'));
    screen.fake.dialogs.press('<leader>k');
    // The dialog goes away in the next frame.
    await screen.frame();
    await screen.click(2, y);
    expect(await isFolded()).toBe(true);
    screen.fake.dialogs.runSlash('status-sidebar');
    for (const key of ['up', 'return', 'return']) {
      await screen.press(key);
    }
    expect(await rowOf(screen, 'Reset all')).toBe('› Reset all 0 changed');
    expect(await isFolded()).toBe(true);
  });
});
