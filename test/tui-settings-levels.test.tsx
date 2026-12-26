import { afterEach, describe, expect, test } from 'vitest';
import { EYE_OFF, EYE_ON } from './glyphs.ts';
import type { OpenedView } from './open-settings-view.tsx';
import { helpOf, levelsOf, listOf, openSettingsView } from './open-settings-view.tsx';
import { dialogTheme } from './render.ts';

const SUCCESS = dialogTheme.text.feedback.success.base;

let view: OpenedView | undefined;
afterEach(() => {
  view?.destroy();
  view = undefined;
});

// Opens the settings view and presses the keys in sequence.
async function opened(
  keys: ReadonlyArray<string> = [],
  ...input: Parameters<typeof openSettingsView>
): Promise<OpenedView> {
  view = await openSettingsView(...input);
  for (const key of keys) {
    // Each key needs the result of the key before it.
    await view.press(key);
  }
  return view;
}

const PLUGINS = ['return'];
// `MCP` is the fifth Sidebar plugin.
const TO_MCP = [...PLUGINS, 'down', 'down', 'down', 'down'];
const MCP = [...TO_MCP, 'return'];
const AGENTS = [...PLUGINS, 'up', 'return'];

const keysOf = async ({ rows }: OpenedView): Promise<ReadonlyArray<string>> => {
  const all = await rows();
  return all.slice(all.lastIndexOf('─'.repeat(all[1]?.length ?? 0)) + 1);
};

describe('the levels', () => {
  test('enter on Sidebar plugins opens the level Plugins, and enter there opens 1 Sidebar plugin', async () => {
    const screen = await opened();
    expect((await listOf(screen))[0]).toBe('› Sidebar plugins 6/6 ›');
    await screen.press('return');
    expect(await levelsOf(screen)).toBe('Status sidebar settings › Plugins');
    await screen.press('down');
    await screen.press('return');
    expect(await levelsOf(screen)).toBe('Status sidebar settings › Plugins › Speed');
  });

  test('esc goes 1 level back with the previous row selected, and then closes the dialog', async () => {
    const screen = await opened(MCP);
    await screen.press('escape');
    expect(await levelsOf(screen)).toBe('Status sidebar settings › Plugins');
    expect(await screen.selectedRow()).toBe('MCP');
    await screen.press('escape');
    expect(await levelsOf(screen)).toBe('Status sidebar settings');
    expect(await screen.selectedRow()).toBe('Sidebar plugins');
    await screen.press('escape');
    expect(await screen.dialog.frame()).toBeUndefined();
  });

  test.each([
    ['Plugins', PLUGINS],
    ['1 Sidebar plugin', MCP],
  ])('a click on esc in the title of the level %s closes the dialog', async (_level, keys) => {
    const screen = await opened(keys);
    await screen.clickOn('Status sidebar settings', 'esc');
    expect(await screen.dialog.frame()).toBeUndefined();
  });

  test('a click on a row opens its level and keeps the dialog open', async () => {
    const screen = await opened();
    await screen.clickOn('Sidebar plugins', '6/6');
    await screen.clickOn('Agents & shells');
    expect(await levelsOf(screen)).toBe('Status sidebar settings › Plugins › Agents & shells');
  });

  test('the settings view opens again at the top level', async () => {
    const screen = await opened(MCP);
    screen.fake.dialogs.press('<leader>k');
    screen.fake.dialogs.press('<leader>k');
    expect(await levelsOf(screen)).toBe('Status sidebar settings');
  });
});

const HELP = 'enter opens the settings of this Sidebar plugin.';

const sidebarOf = async ({ frame }: OpenedView): Promise<string> => (await frame()).join('\n');

describe('the level Plugins', () => {
  test('shows each Sidebar plugin in the sequence, with the eye and the start state', async () => {
    const screen = await opened(PLUGINS, {
      options: {
        order: ['mcp', 'todo'],
        plugins: { mcp: { startState: 'folded' }, speed: { enabled: false } },
      },
    });
    expect(await listOf(screen)).toEqual([
      `› ${EYE_ON} MCP folded ›`,
      `› ${EYE_ON} Todo last ›`,
      `› ${EYE_ON} Context last ›`,
      `› ${EYE_OFF} Speed last ›`,
      `› ${EYE_ON} Skills last ›`,
      `› ${EYE_ON} Agents & shells last ›`,
    ]);
    expect(await screen.colorOf('MCP', EYE_ON)).toEqual(SUCCESS);
    expect(await screen.colorOf('Speed', EYE_OFF)).toEqual(dialogTheme.text.faint);
    expect(await helpOf(screen)).toEqual([HELP]);
    expect(await keysOf(screen)).toEqual([
      '↑↓ select  enter settings  x on/off  k/j move  esc back',
    ]);
  });

  test('x turns the selected Sidebar plugin off and on, and the Sidebar changes at once', async () => {
    const screen = await opened(TO_MCP);
    expect(await sidebarOf(screen)).toContain('MCP');
    await screen.press('x');
    expect((await listOf(screen))[4]).toBe(`› ${EYE_OFF} MCP • last ›`);
    expect(await sidebarOf(screen)).not.toMatch(/^.{0,4}MCP/mu);
    await screen.press('escape');
    expect((await listOf(screen))[0]).toBe('› Sidebar plugins 5/6 ›');
    await screen.press('return');
    await screen.press('down');
    await screen.press('x');
    expect((await listOf(screen))[1]).toBe(`› ${EYE_OFF} Speed • last ›`);
    await screen.press('x');
    expect((await listOf(screen))[1]).toBe(`› ${EYE_ON} Speed last ›`);
  });

  test('a click on the eye turns the Sidebar plugin on or off, and opens no level', async () => {
    const screen = await opened(PLUGINS);
    await screen.clickOn('Speed', EYE_ON);
    expect((await listOf(screen))[1]).toBe(`› ${EYE_OFF} Speed • last ›`);
    expect(await screen.selectedRow()).toBe('Speed');
    await screen.clickOn('Speed', EYE_OFF, 2);
    expect((await listOf(screen))[1]).toBe(`› ${EYE_OFF} Speed • last ›`);
    await screen.clickOn('Speed', EYE_OFF);
    expect((await listOf(screen))[1]).toBe(`› ${EYE_ON} Speed last ›`);
  });

  test('x does nothing at the other levels', async () => {
    const screen = await opened(['x']);
    expect((await listOf(screen))[0]).toBe('› Sidebar plugins 6/6 ›');
    await screen.press('return');
    await screen.press('return');
    await screen.press('x');
    await screen.press('escape');
    expect((await listOf(screen))[0]).toBe(`› ${EYE_ON} Context last ›`);
  });

  test('r on a changed on and off resets only on and off', async () => {
    const screen = await opened(TO_MCP, {
      settings: { 'plugins.mcp.enabled': false, 'plugins.mcp.rowLimit': 8 },
    });
    expect(await helpOf(screen)).toEqual([HELP, '• changed, reset: on (default)']);
    await screen.press('r');
    expect((await listOf(screen))[4]).toBe(`› ${EYE_ON} MCP • last ›`);
    expect(await helpOf(screen)).toEqual([HELP, '• changed, enter shows the changed settings']);
    await screen.press('r');
    await screen.press('return');
    expect((await listOf(screen))[1]).toBe('› Row limit • 8');
  });

  test.each(['startState', 'rowLimit', 'toasts'])(
    'a changed %s gives the mark, and the help tells that enter shows it',
    async (name) => {
      const value = { startState: 'folded', rowLimit: 8, toasts: false }[name];
      const screen = await opened([...PLUGINS, 'up'], {
        settings: { [`plugins.agents.${name}`]: value },
      });
      expect(await screen.colorOf('Agents & shells', '•')).toEqual(dialogTheme.text.base);
      expect(await helpOf(screen)).toEqual([HELP, '• changed, enter shows the changed settings']);
    },
  );
});

// The titles in the Sidebar, from the top to the bottom.
const sequenceOf = async (screen: OpenedView): Promise<ReadonlyArray<string>> =>
  (await screen.frame()).flatMap(
    (row) =>
      /^.{0,4}(?<title>Context|Speed|Todo|Skills|MCP|Agents)\b/u.exec(row)?.groups?.['title'] ?? [],
  );

const titlesOf = async (screen: OpenedView): Promise<ReadonlyArray<string>> =>
  (await listOf(screen)).map((row) => /[A-Z]\w+/u.exec(row)?.[0] ?? '');

describe('a move in the level Plugins', () => {
  test('with k and j keeps the Sidebar plugin selected, and the Sidebar changes at once', async () => {
    const screen = await opened([...PLUGINS, 'down']);
    await screen.press('j');
    await screen.press('j');
    const down = ['Context', 'Todo', 'Skills', 'Speed', 'MCP', 'Agents'];
    expect(await titlesOf(screen)).toEqual(down);
    expect(await sequenceOf(screen)).toEqual(down);
    expect(await screen.selectedRow()).toBe('Speed');
    await screen.press('k');
    const up = ['Context', 'Todo', 'Speed', 'Skills', 'MCP', 'Agents'];
    expect(await titlesOf(screen)).toEqual(up);
    expect(await sequenceOf(screen)).toEqual(up);
    expect(await screen.selectedRow()).toBe('Speed');
  });

  test.each([
    ['k', PLUGINS, 'Context'],
    ['j', [...PLUGINS, 'up'], 'Agents & shells'],
  ])('with %s does nothing at the end of the list', async (key, keys, title) => {
    const screen = await opened(keys);
    const before = await listOf(screen);
    await screen.press(key);
    expect(await listOf(screen)).toEqual(before);
    expect(await screen.selectedRow()).toBe(title);
  });

  test('with a click on ▲ and ▼, which only the selected row has', async () => {
    const screen = await opened([...PLUGINS, 'down'], {
      settings: { 'plugins.speed.startState': 'folded' },
    });
    expect((await screen.rows()).join('\n').match(/[▲▼]/gu)).toEqual(['▲', '▼']);
    expect((await screen.rows())[3]).toMatch(/ {2}▲ ▼ {2}• folded ›$/u);
    expect(await screen.colorOf('Speed', '▲')).toEqual(dialogTheme.text.base);
    await screen.clickOn('Speed', '▼');
    expect((await titlesOf(screen)).slice(0, 3)).toEqual(['Context', 'Todo', 'Speed']);
    expect(await screen.selectedRow()).toBe('Speed');
    await screen.clickOn('Speed', '▲');
    await screen.clickOn('Speed', '▲');
    expect((await titlesOf(screen)).slice(0, 3)).toEqual(['Speed', 'Context', 'Todo']);
    await screen.clickOn('Speed', '▼', 2);
    expect((await titlesOf(screen))[0]).toBe('Speed');
    expect(await levelsOf(screen)).toBe('Status sidebar settings › Plugins');
  });

  test('a click on the space after ▼ does the same as enter', async () => {
    const screen = await opened([...PLUGINS, 'down']);
    await screen.clickOn('Speed', ' last ›');
    expect(await levelsOf(screen)).toBe('Status sidebar settings › Plugins › Speed');
  });

  test('keeps the moved row visible on a screen with 18 rows', async () => {
    const screen = await opened(PLUGINS, {}, { width: 50, height: 18 });
    for (const key of ['j', 'j', 'j', 'j', 'j', 'k', 'k', 'k', 'k', 'k']) {
      await screen.press(key);
      expect(await titlesOf(screen)).toHaveLength(4);
      expect(await titlesOf(screen)).toContain('Context');
      expect(await screen.selectedRow()).toBe('Context');
    }
    expect((await titlesOf(screen))[0]).toBe('Context');
  });

  test('does nothing at the other levels', async () => {
    const screen = await opened(['down', 'j', 'up', ...PLUGINS, 'return', 'j', 'escape']);
    expect((await titlesOf(screen))[0]).toBe('Context');
  });
});

describe('the level of 1 Sidebar plugin', () => {
  test.each([
    ['Context', PLUGINS, ['Start state ‹ last ›']],
    ['MCP', TO_MCP, ['Start state ‹ last ›', 'Row limit 4']],
    ['Skills', [...PLUGINS, 'down', 'down', 'down'], ['Start state ‹ last ›', 'Row limit 4']],
    ['Agents & shells', [...PLUGINS, 'up'], ['Start state ‹ last ›', 'Row limit 4', 'Toasts on']],
  ])('of %s shows Start state and then only its own settings', async (_title, keys, rows) => {
    const screen = await opened([...keys, 'return']);
    expect(await listOf(screen)).toEqual(rows.map((row) => `› ${row}`));
    expect(await keysOf(screen)).toEqual(['↑↓ select  enter/←→ change  r reset  esc back']);
  });

  test('a step from all gives 1, and the reverse', async () => {
    const screen = await opened([...MCP, 'down'], { settings: { 'plugins.mcp.rowLimit': 'all' } });
    await screen.press('right');
    expect((await listOf(screen))[1]).toBe('› Row limit • ‹ 1 ›');
    await screen.press('left');
    expect((await listOf(screen))[1]).toBe('› Row limit • ‹ all ›');
    await screen.press('return');
    expect((await listOf(screen))[1]).toBe('› Row limit • ‹ 1 ›');
  });

  test('a change of Start state folds the Sidebar plugin at once', async () => {
    const screen = await opened([...PLUGINS, 'return']);
    expect(await sidebarOf(screen)).toMatch(/▼ Context/u);
    await screen.press('right');
    expect(await sidebarOf(screen)).toMatch(/▶\uFE0E? Context/u);
  });

  test('a change of Toasts shows the mark, and r resets it', async () => {
    const screen = await opened([...AGENTS, 'up', 'space']);
    expect((await listOf(screen))[2]).toBe('› Toasts • ‹ off ›');
    expect(await helpOf(screen)).toEqual([
      'Shows a toast for each subagent and shell.',
      '• changed, reset: on (default)',
    ]);
    await screen.press('r');
    expect((await listOf(screen))[2]).toBe('› Toasts ‹ on ›');
  });
});

test('all levels work on the home screen, with no session', async () => {
  const screen = await opened(PLUGINS, { route: () => ({ type: 'home' }) });
  screen.show(false);
  await screen.press('x');
  expect((await listOf(screen))[0]).toBe(`› ${EYE_OFF} Context • last ›`);
  await screen.press('return');
  await screen.press('right');
  expect(await listOf(screen)).toEqual(['› Start state • ‹ folded ›']);
  await screen.press('escape');
  expect((await listOf(screen))[0]).toBe(`› ${EYE_OFF} Context • folded ›`);
});

test('on a screen with 50 columns, the keys need 2 lines, and esc stays in the title row', async () => {
  const screen = await opened(PLUGINS, {}, { width: 50, height: 18 });
  expect(await keysOf(screen)).toEqual([
    '↑↓ select  enter settings  x on/off',
    'k/j move  esc back',
  ]);
  await screen.press('up');
  expect(await screen.selectedRow()).toBe('Agents & shells');
  await screen.press('return');
  expect((await screen.rows())[0]).toMatch(/^Status sidebar settings › Plugins › A\S* +esc$/u);
  await screen.clickOn('Status sidebar settings', 'esc');
  expect(await screen.dialog.frame()).toBeUndefined();
});
