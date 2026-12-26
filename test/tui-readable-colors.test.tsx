import { RGBA, rgbToHex } from '@opentui/core';
import { createSignal } from 'solid-js';
import { describe, expect, onTestFinished, test } from 'vitest';
import type { Host } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { openAgents, shell } from './open-agents.tsx';
import { openSettingsView } from './open-settings-view.tsx';
import { openSidebar } from './open-sidebar.tsx';
import { hostTheme } from './render.ts';

const BLACK = '#101010';
const FOLDER = '/srv/app';

// A git state that shows each color of the Header.
const STATUS = `# branch.head main\n# stash 2\n1 .M N... 100644 100644 100644 ${'a'.repeat(40)} ${'a'.repeat(40)} a\n`;

// A text of the Sidebar in each color.
const TEXTS = {
  main: FOLDER,
  muted: 'lines changed',
  faint: '═',
  line: '─',
  success: '+24',
  warning: '!1',
  error: '-1 lines',
  accent: '≡2',
} as const;

const hexOf = (color: RGBA | undefined): string | undefined => color && rgbToHex(color);

type Role = keyof typeof TEXTS;
// `background` is the background of a dialog. `raised` is the background of the Sidebar, and its default is `background`.
type Colors = Readonly<
  Partial<Record<Role | 'added' | 'removed' | 'background' | 'raised', string>>
>;

// Gives an opencode theme with invented colors. Each other color is readable on black. `dialog` has the colors of a dialog.
function inventedTheme(colors: Colors, dialog?: Colors): Host['theme'] {
  const { text, hue, border, diff } = hostTheme;
  const { feedback } = text;
  const color = (name: keyof Colors, other: RGBA): RGBA => {
    const hex = colors[name];
    return hex === undefined ? other : RGBA.fromHex(hex);
  };
  const background = color('background', RGBA.fromHex(BLACK));
  return {
    text: {
      base: color('main', text.base),
      muted: color('muted', text.muted),
      faint: color('faint', text.faint),
      feedback: {
        success: { base: color('success', feedback.success.base) },
        warning: { base: color('warning', feedback.warning.base) },
        error: { base: color('error', feedback.error.base) },
      },
    },
    hue: { accent: { 400: color('accent', hue.accent[400]) } },
    border: { base: color('line', border.base) },
    background: {
      base: background,
      raised: { base: color('raised', background), max: hostTheme.background.raised.max },
    },
    diff: {
      highlight: {
        added: color('added', diff.highlight.added),
        removed: color('removed', diff.highlight.removed),
      },
    },
    surface: () => inventedTheme(dialog ?? colors),
  };
}

// Draws the Sidebar with the opencode theme. The returned function gives the color of a text in the newest frame.
async function openWith(
  theme: () => Host['theme'],
): Promise<(role: Role) => Promise<string | undefined>> {
  const { git } = fakeGit({ [FOLDER]: { status: STATUS, numstat: '24\t1\ta\n' } });
  const screen = await openSidebar(fakeHost({ theme }), git);
  onTestFinished(screen.destroy);
  return async (role) => {
    const rows = await screen.frame();
    const row = rows.findIndex((text) => text.includes(TEXTS[role]));
    const color = screen.fg(row, rows[row]?.indexOf(TEXTS[role]) ?? 0);
    return hexOf(color);
  };
}

// The colors in this file are invented. A different APCA and OKLCH library calculated the corrected ones.
describe('a weak color', () => {
  const LIGHT = { background: '#f0f0f0', main: '#111111' };

  test.each<[string, Role, string, Colors]>([
    ['muted text becomes lighter', 'muted', '#777777', { muted: '#444444' }],
    ['faint text becomes lighter', 'faint', '#606060', { faint: '#333333' }],
    ['a line becomes lighter', 'line', '#404040', { line: '#222222' }],
    ['the warning color keeps its hue', 'warning', '#ab8555', { warning: '#664411' }],
    [
      'the success color becomes the color for added lines',
      'success',
      '#66ffaa',
      { success: '#115533', added: '#66ffaa' },
    ],
    [
      'the error color becomes the color for removed lines',
      'error',
      '#ffaaaa',
      { error: '#772222', removed: '#ffaaaa' },
    ],
    [
      'the success color keeps its hue when the color for added lines is also weak',
      'success',
      '#5a9972',
      { success: '#115533', added: '#225522' },
    ],
    [
      'the error color keeps its hue when the color for removed lines is also weak',
      'error',
      '#ce716b',
      { error: '#772222', removed: '#552222' },
    ],
    [
      'the accent becomes the main text color',
      'accent',
      '#dedede',
      { accent: '#772222', main: '#dedede' },
    ],
    [
      'muted text becomes darker on a light background',
      'muted',
      '#b6b6b6',
      { ...LIGHT, muted: '#dddddd' },
    ],
    [
      'the warning color becomes darker on a light background',
      'warning',
      '#c0a03e',
      { ...LIGHT, warning: '#e0c060' },
    ],
    // On this background, the terminal shows `#4c4c4c`.
    ['a partly transparent color becomes lighter', 'muted', '#777777', { muted: '#ffffff40' }],
    ['a transparent color becomes visible', 'muted', '#777777', { muted: '#ffffff00' }],
  ])('%s', async (_case, role, expected, colors) => {
    const colorOf = await openWith(() => inventedTheme(colors));
    expect(await colorOf(role)).toBe(expected);
  });
});

// Each color has only a little more contrast than its minimum. No state color has the contrast of a corrected one.
const READABLE: Colors = {
  main: '#dedede',
  muted: '#777777',
  faint: '#606060',
  line: '#404040',
  success: '#2e8b57',
  warning: '#a07030',
  error: '#cc6666',
  accent: '#aa7733',
};

const WEAK: Colors = {
  main: '#222222',
  muted: '#444444',
  faint: '#333333',
  line: '#222222',
  success: '#115533',
  warning: '#664411',
  error: '#772222',
  accent: '#662266',
};

const ROLES = ['main', 'muted', 'faint', 'line', 'success', 'warning', 'error', 'accent'] as const;

const drawn = async (colorOf: Awaited<ReturnType<typeof openWith>>): Promise<Colors> => {
  const colors: Partial<Record<Role, string>> = {};
  for (const role of ROLES) {
    colors[role] = await colorOf(role);
  }
  return colors;
};

describe('the Sidebar keeps', () => {
  test('each readable color', async () => {
    expect(await drawn(await openWith(() => inventedTheme(READABLE)))).toEqual(READABLE);
  });

  test('a weak main text color', async () => {
    const colorOf = await openWith(() => inventedTheme({ main: '#222222' }));
    expect(await colorOf('main')).toBe('#222222');
  });

  test('a color that is readable only on the background of the Sidebar', async () => {
    const colorOf = await openWith(() =>
      inventedTheme({ background: '#f0f0f0', raised: BLACK, muted: '#dddddd' }),
    );
    expect(await colorOf('muted')).toBe('#dddddd');
  });

  // The Plugin does not know the color behind such a background.
  test.each([
    ['transparent', '#10101000'],
    ['partly transparent', '#10101080'],
  ])('each color on a %s background', async (_case, background) => {
    expect(await drawn(await openWith(() => inventedTheme({ ...WEAK, background })))).toEqual(WEAK);
  });
});

describe('a dialog uses its own background', () => {
  // The Sidebar shows this muted color with no correction. In the dialog, it is weak.
  const theme = inventedTheme(
    { muted: '#dddddd' },
    {
      background: '#f0f0f0',
      raised: BLACK,
      main: '#111111',
      muted: '#dddddd',
    },
  );

  test('in the settings view', async () => {
    const view = await openSettingsView({ theme: () => theme });
    onTestFinished(view.destroy);
    expect(hexOf(await view.colorOf('Status sidebar settings', 'esc'))).toBe('#b6b6b6');
  });

  test('in the shell output dialog', async () => {
    const screen = await openAgents({
      theme: () => theme,
      jobs: () => [shell('npm test', 5)],
      terminal: { width: 160, height: 40 },
    });
    onTestFinished(screen.destroy);
    await screen.frame();
    // The row of the shell is below the title row, a blank row, and the row of the group.
    await screen.slowClick(6, 3);
    const rows = (await screen.dialog.frame()) ?? [];
    expect(rows[3]).toBe('npm test');
    expect(hexOf(screen.dialog.fg(3, 3))).toBe('#b6b6b6');
  });
});

describe('a change of the opencode theme', () => {
  test('changes the colors of the Sidebar', async () => {
    const [colors, setColors] = createSignal<Colors>({ muted: '#dddddd', accent: '#aa7733' });
    const colorOf = await openWith(() => inventedTheme(colors()));
    expect([await colorOf('muted'), await colorOf('accent')]).toEqual(['#dddddd', '#aa7733']);
    setColors({ background: '#f0f0f0', main: '#111111', muted: '#dddddd', accent: '#e0c060' });
    expect([await colorOf('muted'), await colorOf('accent')]).toEqual(['#b6b6b6', '#111111']);
  });

  test('changes the colors of an open dialog', async () => {
    const [colors, setColors] = createSignal<Colors>({ muted: '#dddddd' });
    const view = await openSettingsView({ theme: () => inventedTheme(colors()) });
    onTestFinished(view.destroy);
    const muted = async (): Promise<string | undefined> =>
      hexOf(await view.colorOf('Status sidebar settings', 'esc'));
    expect(await muted()).toBe('#dddddd');
    setColors({ background: '#f0f0f0', main: '#111111', muted: '#dddddd' });
    expect(await muted()).toBe('#b6b6b6');
  });
});
