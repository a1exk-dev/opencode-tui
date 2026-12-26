import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { ShellState } from '../src/host.ts';
import { fakeShell } from './fake-shell.ts';
import { NOW, openAgents, shell, subagent } from './open-agents.tsx';
import { dialogTheme, theme } from './render.ts';

const TERMINAL = { width: 160, height: 40 };
// The row of the first shell, below the title row, a blank row, and the row of the group.
const SHELL_ROW = 3;
const SECOND_MS = 1000;

type Setup = Partial<Parameters<typeof openAgents>[0]> & {
  readonly server?: ReturnType<typeof fakeShell>;
};

// Draws a Sidebar with 1 shell.
async function openShells({ server = fakeShell(), ...rest }: Setup = {}) {
  const screen = await openAgents({
    jobs: () => [shell('npm test', 5)],
    shells: server.shells,
    terminal: TERMINAL,
    ...rest,
  });
  await screen.frame();
  return {
    ...screen,
    server,
    later: async (ms = SECOND_MS) => {
      await vi.advanceTimersByTimeAsync(ms);
    },
  };
}

// Also opens the dialog of the shell. The result of `frame` has only the output rows with text and the rows below them.
async function openOutput(setup: Setup = {}) {
  const screen = await openShells(setup);
  await screen.slowClick(6, SHELL_ROW);
  return screen;
}

type Opened = Awaited<ReturnType<typeof openOutput>>;

// The rows with text below the command.
const bodyOf = async ({ dialog }: Opened): Promise<ReadonlyArray<string>> =>
  ((await dialog.frame()) ?? []).filter((row) => row !== '').slice(2);

const stateOf = async ({ dialog }: Opened): Promise<string | undefined> =>
  /^Shell output +(.*) {2}esc$/.exec((await dialog.frame())?.[1] ?? '')?.[1];

// `count` rows, for example `row 0001`. Each of them has 9 bytes with its line break.
const rows = (count: number): string =>
  Array.from({ length: count }, (_, index) => `row ${String(index + 1).padStart(4, '0')}\n`).join(
    '',
  );

const LOADING = 'Loading output…';
const EMPTY = 'No captured output.';
const OMITTED = 'Earlier output omitted · showing recent output';
const RETRYING = 'Unable to read shell output. Retrying…';
const GONE = 'Shell output is no longer available.';

// The first and the last of the 18 rows of the output that the dialog shows.
const shownRows = async (
  screen: Opened,
): Promise<readonly [string | undefined, string | undefined]> => {
  const output = (await bodyOf(screen)).filter((row) => row.startsWith('row'));
  return [output[0], output.at(-1)];
};

// Examines that the dialog is closed and that no more request follows.
const expectSilence = async (screen: Opened): Promise<void> => {
  expect(await screen.dialog.frame()).toBeUndefined();
  const sent = screen.server.requests.length;
  screen.server.answer('normally');
  await screen.later(5000);
  expect(screen.server.requests).toHaveLength(sent);
};

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
    now: NOW,
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the output dialog of a shell', () => {
  test('opens after a left click with the command, the state, and the output', async () => {
    const screen = await openOutput({ server: fakeShell('PASS one\nPASS two\n') });
    const frame = (await screen.dialog.frame()) ?? [];
    expect(frame.slice(0, 7)).toEqual([
      '',
      expect.stringMatching(/^Shell output +Running {2}esc$/),
      '',
      'npm test',
      '',
      'PASS one',
      'PASS two',
    ]);
    expect(screen.dialogs.options()).toEqual({ size: 'xlarge', centered: true });
    // The output has 18 rows, for 40 rows of the terminal.
    expect(frame).toHaveLength(5 + 18 + 1);
    expect(screen.dialog.fg(1, 3)).toEqual(dialogTheme.text.base);
    expect(screen.dialog.fg(1, 112)).toEqual(dialogTheme.text.muted);
    expect(screen.dialog.fg(3, 3)).toEqual(dialogTheme.text.muted);
    expect(screen.dialog.fg(5, 3)).toEqual(dialogTheme.text.base);
    screen.destroy();
  });

  test('opens for a shell of a subagent, with the folder of the subagent', async () => {
    const screen = await openOutput({
      tree: () => ({ ses_a: subagent('Map', 'explore', 9) }),
      running: () => [],
      sessions: () => ({ ses_1: '/srv/app', ses_a: '/srv/other' }),
      jobs: () => [shell('npm test', 5, 'ses_a')],
      server: fakeShell('PASS\n'),
    });
    expect(await bodyOf(screen)).toEqual(['PASS']);
    expect(screen.server.requests.map(({ id, location }) => [id, location])).toEqual(
      Array.from({ length: 3 }, () => ['sh_npm test', { directory: '/srv/other' }]),
    );
    screen.destroy();
  });

  test('does not open after a right click or after a text selection', async () => {
    const screen = await openShells();
    await screen.slowClick(6, SHELL_ROW, 2);
    expect(await screen.dialog.frame()).toBeUndefined();
    await screen.select(6, SHELL_ROW, 10);
    expect(await screen.dialog.frame()).toBeUndefined();
    expect(screen.server.requests).toEqual([]);
    screen.destroy();
  });

  test('has the row background and the main text color under the pointer', async () => {
    const screen = await openShells();
    const isHighlighted = async (): Promise<boolean | undefined> => {
      await screen.frame();
      expect(screen.fg(SHELL_ROW, 6)).toEqual(theme.text.base);
      return screen.bg(SHELL_ROW, 6)?.equals(theme.rowBackground);
    };
    expect(await isHighlighted()).toBe(false);
    await screen.point(20, SHELL_ROW);
    expect(await isHighlighted()).toBe(true);
    await screen.point(20, 0);
    expect(await isHighlighted()).toBe(false);
    screen.destroy();
  });

  test('shows a command on a maximum of 3 rows', async () => {
    const command = 'one\ntwo\nthree\nfour';
    const screen = await openOutput({ jobs: () => [shell(command, 5)] });
    expect((await screen.dialog.frame())?.slice(3, 8)).toEqual(['one', 'two', 'three', '', EMPTY]);
    screen.destroy();
  });

  test('shows new output after 1 second, with only 1 request at a time', async () => {
    const screen = await openOutput({ server: fakeShell('one\n') });
    screen.server.write('two\n');
    await screen.later(999);
    expect(await bodyOf(screen)).toEqual(['one']);
    await screen.later(1);
    expect(await bodyOf(screen)).toEqual(['one', 'two']);
    screen.server.answer('hold');
    await screen.later(5000);
    const sent = screen.server.requests.length;
    await screen.later(5000);
    expect(screen.server.requests).toHaveLength(sent);
    screen.server.answer('normally');
    await screen.later(3000);
    expect(screen.server.mostAtOnce()).toBe(1);
    screen.destroy();
  });

  test('draws nothing again while the shell writes nothing', async () => {
    // With no shell in the Sidebar, no elapsed time changes.
    const [jobs, setJobs] = createSignal([shell('npm test', 5)]);
    const screen = await openOutput({ jobs, server: fakeShell('one\n') });
    setJobs([]);
    await screen.dialog.frame();
    const before = screen.redraws();
    await screen.later(3000);
    expect(screen.server.requests.length).toBeGreaterThan(3);
    expect(screen.redraws()).toBe(before);
    screen.destroy();
  });

  test.each<[ShellState, string]>([
    [{ status: 'exited', exit: 3 }, 'Exited · code 3'],
    [{ status: 'exited', exit: 0 }, 'Exited · code 0'],
    [{ status: 'exited' }, 'Exited'],
    [{ status: 'timeout' }, 'Timed out'],
    [{ status: 'killed' }, 'Killed'],
  ])('stays open after the end %o, with the state and the last lines', async (state, text) => {
    const [jobs, setJobs] = createSignal([shell('npm test', 5)]);
    const screen = await openOutput({ jobs, server: fakeShell('one\n') });
    expect(await stateOf(screen)).toBe('Running');
    setJobs([]);
    screen.server.write('two\n');
    screen.server.end(state);
    await screen.later();
    expect(await stateOf(screen)).toBe(text);
    expect(await bodyOf(screen)).toEqual(['one', 'two']);
    screen.server.write('last\n');
    await screen.later();
    expect(await bodyOf(screen)).toEqual(['one', 'two', 'last']);
    screen.destroy();
  });

  test('shows only the last 64 KiB at the start, and tells that older output is absent', async () => {
    // 64 KiB are 65,536 bytes: 7281 full rows and 7 more bytes.
    const screen = await openOutput({ server: fakeShell(rows(8000)) });
    expect((await bodyOf(screen))[0]).toBe(OMITTED);
    screen.dialogs.press('home');
    expect((await bodyOf(screen)).slice(0, 3)).toEqual([OMITTED, 'w 0719', 'row 0720']);
    screen.destroy();
  });

  test('drops the oldest output when a shell writes more than 64 KiB', async () => {
    // Each `é` has 2 bytes, so the limit is 32,768 characters.
    const screen = await openOutput({ server: fakeShell('old\n') });
    expect(await bodyOf(screen)).toEqual(['old']);
    screen.server.write(`${'é'.repeat(99)}\n`.repeat(400));
    await screen.later();
    await screen.later(1);
    expect((await bodyOf(screen))[0]).toBe(OMITTED);
    screen.dialogs.press('home');
    expect(await bodyOf(screen)).not.toContain('old');
    screen.destroy();
  });

  test('shows no `omitted` text for exactly 64 KiB', async () => {
    const screen = await openOutput({ server: fakeShell('a'.repeat(65_536)) });
    expect((await bodyOf(screen))[0]).not.toBe(OMITTED);
    screen.destroy();
  });

  test('reads the next piece immediately when the server already has it', async () => {
    const screen = await openOutput({ server: fakeShell('one\n') });
    screen.server.write(`${rows(8000)}end\n`);
    await screen.later();
    await screen.later(1);
    expect((await bodyOf(screen)).at(-1)).toBe('end');
    screen.destroy();
  });

  test('removes the ANSI escape sequences and shows each return as a line break', async () => {
    const link = '\u001B]8;;https://example.com\u0007link\u001B]8;;\u0007';
    const screen = await openOutput({
      server: fakeShell(`\u001B[1;31m${'red'}\u001B[0m\r\n10%\r20%\r\n${link}\u001B[2K\n\u001B[3`),
    });
    screen.server.write(`2m${'green'}\r`);
    await screen.later();
    screen.server.write('\nnext');
    await screen.later();
    const frame = (await screen.dialog.frame()) ?? [];
    expect(frame.slice(5, 12)).toEqual(['red', '10%', '20%', 'link', 'green', 'next', '']);
    screen.destroy();
  });

  // Each text has a sequence that starts before the last 64 KiB and ends in them.
  test.each([
    ['a color', '\u001B[1;31m', 3],
    ['a link', `\u001B]8;;https://example.com/${'a'.repeat(3000)}\u0007`, 2000],
    ['the end of a link', '\u001B]8;;https://example.com\u001B\\', 1],
  ])('does not show the rest of %s that the limit cut', async (_case, sequence, rest) => {
    const text = `x\n${rows(7000)}`;
    const after = text.padEnd(65_536 - rest, 'z');
    const screen = await openOutput({ server: fakeShell(`old\n${sequence}${after}`) });
    await screen.dialog.frame();
    screen.dialogs.press('home');
    expect((await bodyOf(screen)).slice(0, 3)).toEqual([OMITTED, 'x', 'row 0001']);
    screen.destroy();
  });

  test('does not show the rest of a color that new output cuts', async () => {
    const screen = await openOutput({ server: fakeShell(`old\n\u001B[1;31mx\n${rows(7000)}`) });
    // The new text moves the limit to the third byte of the sequence.
    screen.server.write('z'.repeat(65_536 - 63_000 - 2 - 5));
    await screen.later();
    await screen.dialog.frame();
    screen.dialogs.press('home');
    expect((await bodyOf(screen)).slice(0, 3)).toEqual([OMITTED, 'x', 'row 0001']);
    screen.destroy();
  });

  test('tells that it loads before the first answer, and that there is no output', async () => {
    const server = fakeShell();
    server.answer('hold');
    const screen = await openOutput({ server });
    expect(await bodyOf(screen)).toEqual([LOADING]);
    server.answer('normally');
    await screen.later(1);
    expect(await bodyOf(screen)).toEqual([EMPTY]);
    screen.destroy();
  });

  test.each(['fail', 'misplace'] as const)(
    'shows the error of a request (%s) and tries again after 1 second',
    async (how) => {
      const screen = await openOutput({ server: fakeShell('one\n') });
      screen.server.answer(how);
      await screen.later();
      expect(await bodyOf(screen)).toEqual(['one', RETRYING]);
      expect(screen.dialog.fg((await screen.dialog.frame())?.indexOf(RETRYING) ?? 0, 3)).toEqual(
        dialogTheme.text.feedback.error.base,
      );
      screen.server.write('two\n');
      screen.server.answer('normally');
      await screen.later(999);
      expect(await bodyOf(screen)).toEqual(['one', RETRYING]);
      await screen.later(1);
      expect(await bodyOf(screen)).toEqual(['one', 'two']);
      screen.destroy();
    },
  );

  test('continues to load when the first request fails', async () => {
    const server = fakeShell('one\n');
    server.answer('fail');
    const screen = await openOutput({ server });
    expect(await bodyOf(screen)).toEqual([LOADING, RETRYING]);
    server.answer('normally');
    await screen.later();
    expect(await bodyOf(screen)).toEqual(['one']);
    screen.destroy();
  });

  test('stops the requests when the server does not have the shell', async () => {
    const screen = await openOutput({ server: fakeShell('one\n') });
    screen.server.answer('lose');
    await screen.later();
    expect(await bodyOf(screen)).toEqual(['one', GONE]);
    const sent = screen.server.requests.length;
    await screen.later(5000);
    expect(screen.server.requests).toHaveLength(sent);
    screen.destroy();
  });

  test('does not tell that it loads when the server never had the shell', async () => {
    const server = fakeShell();
    server.answer('lose');
    const screen = await openOutput({ server });
    expect(await bodyOf(screen)).toEqual([GONE]);
    screen.destroy();
  });
});

describe('the position of the output', () => {
  test('follows the newest line', async () => {
    const screen = await openOutput({ server: fakeShell(rows(30)) });
    // The last row is empty, because the output ends with a line break.
    expect(await shownRows(screen)).toEqual(['row 0014', 'row 0030']);
    screen.server.write('row 0031\n');
    await screen.later();
    expect(await shownRows(screen)).toEqual(['row 0015', 'row 0031']);
    screen.destroy();
  });

  test('moves with the keys, and `end` follows the newest line again', async () => {
    const screen = await openOutput({ server: fakeShell(rows(60)) });
    await screen.dialog.frame();
    const after = async (key: string): Promise<string | undefined> => {
      screen.dialogs.press(key);
      return (await shownRows(screen))[0];
    };
    expect(await after('up')).toBe('row 0043');
    expect(await after('pageup')).toBe('row 0025');
    expect(await after('down')).toBe('row 0026');
    expect(await after('pagedown')).toBe('row 0044');
    expect(await after('home')).toBe('row 0001');
    expect(await after('end')).toBe('row 0044');
    screen.server.write('row 0061\n');
    await screen.later();
    expect((await shownRows(screen))[1]).toBe('row 0061');
    screen.destroy();
  });

  test('moves with the mouse wheel, and new output then does not move the view', async () => {
    const screen = await openOutput({ server: fakeShell(rows(60)) });
    await screen.dialog.frame();
    await screen.dialog.scroll('up', 8);
    const before = await shownRows(screen);
    expect(before[0]).toBe('row 0043');
    screen.server.write('row 0061\nrow 0062\n');
    await screen.later();
    expect(await shownRows(screen)).toEqual(before);
    screen.destroy();
  });

  test('does not move the view when the dialog drops the oldest output', async () => {
    const screen = await openOutput({ server: fakeShell(rows(7281)) });
    await screen.dialog.frame();
    screen.dialogs.press('pageup');
    const before = await shownRows(screen);
    expect(before[0]).toBe('row 7247');
    screen.server.write('more\n'.repeat(500));
    await screen.later();
    expect(await shownRows(screen)).toEqual(before);
    screen.destroy();
  });
});

describe('the end of the output dialog', () => {
  test('sends no request after `esc`', async () => {
    const screen = await openOutput();
    await screen.dialog.frame();
    screen.dialogs.press('escape');
    await expectSilence(screen);
    screen.destroy();
  });

  test('sends no request after a click on `esc` while a request waits', async () => {
    const screen = await openOutput();
    screen.server.answer('hold');
    await screen.later();
    await screen.dialog.frame();
    await screen.dialog.click(111, 1);
    await expectSilence(screen);
    screen.destroy();
  });

  test('closes and sends no request after the Plugin stops', async () => {
    const screen = await openOutput();
    await screen.dialog.frame();
    screen.release();
    await expectSilence(screen);
    screen.destroy();
  });

  test('leaves a dialog of opencode open after the Plugin stops', async () => {
    const screen = await openOutput();
    screen.dialogs.dialog.show((): JSX.Element => <text>Models</text>);
    screen.release();
    expect(await screen.dialog.frame()).toEqual(['', 'Models']);
    screen.destroy();
  });

  test('opens the output of a different shell after a close', async () => {
    const screen = await openOutput({ jobs: () => [shell('one', 5), shell('two', 4)] });
    screen.dialogs.press('escape');
    await screen.slowClick(6, SHELL_ROW + 1);
    expect((await screen.dialog.frame())?.[3]).toBe('two');
    screen.release();
    await expectSilence(screen);
    screen.destroy();
  });
});
