// cspell:ignore calle
import { MouseButtons } from '@opentui/core/testing';
import { createSignal } from 'solid-js';
import { describe, expect, test, vi } from 'vitest';
import { FIRST, SECOND, STILL } from './glyphs.ts';
import { user } from './messages.ts';
import type { Tree } from './open-agents.tsx';
import {
  workRow,
  groupRow,
  LESS,
  MORE,
  NOTHING,
  NOW,
  openAgents,
  subagent,
  title,
  fixClock,
} from './open-agents.tsx';
import { theme } from './render.ts';

const ANIMATIONS_OFF = [
  { id: 'app.toggle.animations', title: 'Enable animations', run: () => undefined },
];

// Subagents with the names, from the oldest to the newest. The oldest one runs for 60 seconds.
const named = (...names: ReadonlyArray<string>): Tree =>
  Object.fromEntries(
    names.map((name, index) => [`ses_${name}`, subagent(name, 'explore', 60 - index)]),
  );

// A subagent of the main session and a nested subagent below it.
const pair = (): Tree => ({
  ses_a: subagent('First', 'explore', 50),
  ses_b: subagent('Second', 'explore', 40, { parentID: 'ses_a' }),
});

// The names in the rows below the group row. The last row is `↓ more` or `↑ less` when the list has one.
const namesIn = (frame: ReadonlyArray<string>): ReadonlyArray<string> =>
  frame.slice(3).map((row) => row.replace(/^ *\S+ +(\S+) +explore.*$/, '$1'));

fixClock();

describe('the running subagents', () => {
  test('shows the example of the spec, with each nested subagent below its parent', async () => {
    const screen = await openAgents({
      // The host gives the sessions in no sequence of time.
      tree: () => ({
        api: subagent('Review the API of the session store', 'general', 50),
        callers: subagent('Find the callers of refresh', 'general', 15, { parentID: 'cache' }),
        cache: subagent('Read the token cache', 'explore', 30, { parentID: 'auth' }),
        auth: subagent('Map the auth flow', 'explore', 84),
      }),
    });
    expect(await screen.frame()).toEqual([
      title('4 running'),
      '',
      groupRow(4),
      `  ${FIRST}  Map the auth fl… explore  1m 24s`,
      `  └ ${FIRST}  Read the token c… explore  30s`,
      `    └ ${FIRST}  Find the calle… general  15s`,
      `  ${FIRST}  Review the API of…  general  50s`,
    ]);
    const { base, muted, faint, feedback } = theme.text;
    const colors = (row: number, ...columns: ReadonlyArray<number>): ReadonlyArray<unknown> =>
      columns.map((column) => screen.fg(row, column));
    expect(colors(0, 36)).toEqual([muted]);
    expect(colors(2, 2, 5, 36)).toEqual([muted, muted, muted]);
    expect(colors(3, 2, 5, 22, 36)).toEqual([feedback.warning.base, base, muted, muted]);
    expect(colors(4, 2, 4, 7, 36)).toEqual([faint, feedback.warning.base, base, muted]);
    expect(colors(5, 4, 6, 9, 36)).toEqual([faint, feedback.warning.base, base, muted]);
    screen.destroy();
  });

  test('shows `nothing running` and no group with no subagent', async () => {
    const screen = await openAgents();
    expect(await screen.frame()).toEqual(NOTHING);
    expect(screen.fg(2, 2)).toEqual(theme.text.muted);
    screen.destroy();
  });

  test('shows no time and no agent name when opencode does not give them', async () => {
    const screen = await openAgents({
      tree: () => ({
        ses_a: { parentID: 'ses_1', time: {} },
        ses_b: subagent('Map the auth flow', 'explore', 5),
      }),
    });
    expect((await screen.frame()).slice(3)).toEqual([
      workRow('Map the auth flow', 'explore  5s'),
      `  ${FIRST}  untitled`,
    ]);
    screen.destroy();
  });

  test('cuts a long agent name and a long name, and keeps the time complete', async () => {
    const screen = await openAgents({
      tree: () => ({
        ses_a: subagent('Check the login form for errors', 'security-reviewer', 3900),
        ses_b: subagent('Map', 'ten-column', 1),
      }),
    });
    expect((await screen.frame()).slice(3)).toEqual([
      `  ${FIRST}  Check the lo… security-…  1h 05m`,
      workRow('Map', 'ten-column  1s'),
    ]);
    screen.destroy();
  });

  test('puts a subagent on the first level when its parent does not run', async () => {
    const tree = {
      ses_a: subagent('First', 'explore', 50),
      ses_b: subagent('Second', 'explore', 40, { parentID: 'ses_a' }),
      ses_c: subagent('Third', 'explore', 30, { parentID: 'ses_b' }),
      ses_d: subagent('Fourth', 'explore', 45),
    };
    const [running, setRunning] = createSignal(Object.keys(tree));
    const screen = await openAgents({ tree: () => tree, running });
    const names = async (): Promise<ReadonlyArray<string>> =>
      (await screen.frame()).slice(3).map((row) => row.replace(/ +explore.*/, ''));
    expect(await names()).toEqual([
      `  ${FIRST}  First`,
      `  └ ${FIRST}  Second`,
      `    └ ${FIRST}  Third`,
      `  ${FIRST}  Fourth`,
    ]);
    setRunning(['ses_a', 'ses_c', 'ses_d']);
    expect(await names()).toEqual([`  ${FIRST}  First`, `  ${FIRST}  Fourth`, `  ${FIRST}  Third`]);
    setRunning(['ses_b', 'ses_c']);
    expect(await names()).toEqual([`  ${FIRST}  Second`, `  └ ${FIRST}  Third`]);
    screen.destroy();
  });

  test('shows a subagent that runs again with an old outcome', async () => {
    const screen = await openAgents({
      tree: () => ({
        ses_a: subagent('Again', 'explore', 7, {
          outcome: 'failed',
          time: { created: NOW - 90_000, busy: NOW - 7000, idle: NOW - 60_000 },
        }),
      }),
    });
    expect((await screen.frame())[3]).toBe(workRow('Again', 'explore  7s'));
    screen.destroy();
  });

  test('shows no row for a subagent that does not run', async () => {
    const screen = await openAgents({
      tree: () => ({
        ses_a: subagent('Never', 'explore', 9, { time: { created: NOW - 9000 } }),
        ses_b: subagent('Works', 'explore', 3),
      }),
      running: () => ['ses_1', 'ses_b'],
    });
    expect(await screen.frame()).toEqual([
      title('1 running'),
      '',
      groupRow(1),
      workRow('Works', 'explore  3s'),
    ]);
    screen.destroy();
  });

  test('shows a running subagent while a revert is active', async () => {
    const screen = await openAgents({
      tree: () => named('one'),
      messages: () => ({ ses_1: [user('msg_1')] }),
      reverts: () => ({ ses_1: 'msg_1' }),
    });
    expect((await screen.frame())[3]).toBe(workRow('one', 'explore  1m 00s'));
    screen.destroy();
  });

  test.each(['replace', 'append'])('is after `MCP` with sidebarMode %s', async (sidebarMode) => {
    const screen = await openAgents({ options: { sidebarMode } });
    // The helper finds the Sidebar plugin by its position after `MCP`.
    expect(await screen.frame()).toEqual(NOTHING);
    screen.destroy();
  });
});

describe('the elapsed time of a running subagent', () => {
  test.each([
    [59, '59s', '1m 00s'],
    [60, '1m 00s', '1m 01s'],
    [3599, '59m 59s', '1h 00m'],
    [3659, '1h 00m', '1h 01m'],
    // The clock of the server can be ahead.
    [-5, '0s', '0s'],
  ])('at %i seconds is %s, and %s after 1 second', async (seconds, before, after) => {
    const screen = await openAgents({
      tree: () => ({ ses_a: subagent('Map', 'explore', seconds) }),
    });
    expect((await screen.frame())[3]).toBe(workRow('Map', `explore  ${before}`));
    vi.advanceTimersByTime(1000);
    expect((await screen.frame())[3]).toBe(workRow('Map', `explore  ${after}`));
    screen.destroy();
  });

  test('starts at the creation of the session when no run started', async () => {
    const screen = await openAgents({
      tree: () => ({ ses_a: subagent('Map', 'explore', 0, { time: { created: NOW - 8000 } }) }),
    });
    expect((await screen.frame())[3]).toBe(workRow('Map', 'explore  8s'));
    screen.destroy();
  });

  test('has a timer only while the time is on the screen', async () => {
    const [tree, setTree] = createSignal<Tree>({});
    const screen = await openAgents({ tree });
    await screen.frame();
    const others = vi.getTimerCount();
    const timers = async (): Promise<number> => {
      await screen.frame();
      return vi.getTimerCount() - others;
    };
    setTree(named('one', 'two'));
    expect(await timers()).toBe(1);
    // The rows show no time.
    setTree({ ses_a: { parentID: 'ses_1', title: 'Map', time: {} } });
    expect(await timers()).toBe(0);
    setTree(named('one'));
    expect(await timers()).toBe(1);
    await screen.click(3, 0);
    expect(await timers()).toBe(0);
    // The time is correct immediately after a pause of the timer.
    vi.advanceTimersByTime(3000);
    await screen.click(3, 0);
    expect((await screen.frame())[3]).toBe(workRow('one', 'explore  1m 03s'));
    setTree({});
    expect(await timers()).toBe(0);
    screen.destroy();
  });
});

describe('the mark of a running subagent', () => {
  test('moves while the main session is idle', async () => {
    const screen = await openAgents({ tree: () => named('one'), running: () => ['ses_one'] });
    await screen.frame();
    await screen.advance(100);
    expect((await screen.frame())[3]).toBe(workRow('one', 'explore  1m 00s', SECOND));
    screen.destroy();
  });

  test('stands still when the animations are off', async () => {
    const screen = await openAgents({ tree: () => named('one'), commands: () => ANIMATIONS_OFF });
    await screen.frame();
    expect(await screen.advance(500)).toBe(0);
    expect((await screen.frame())[3]).toBe(workRow('one', 'explore  1m 00s', STILL));
    screen.destroy();
  });
});

describe('the list of the running subagents', () => {
  test('shows 4 subagents with no `↓ more`', async () => {
    const screen = await openAgents({ tree: () => named('one', 'two', 'three', 'four') });
    expect(namesIn(await screen.frame())).toEqual(['one', 'two', 'three', 'four']);
    screen.destroy();
  });

  test('opens the full list of 5 subagents with a click, and closes it with the next one', async () => {
    const screen = await openAgents({ tree: () => named('one', 'two', 'three', 'four', 'five') });
    const closed = await screen.frame();
    expect(closed.slice(0, 3)).toEqual([title('5 running'), '', groupRow(5)]);
    expect(namesIn(closed)).toEqual(['one', 'two', 'three', 'four', MORE]);
    await screen.click(33, 7);
    expect(namesIn(await screen.frame())).toEqual(['one', 'two', 'three', 'four', 'five', LESS]);
    // The new time does not close the list.
    vi.advanceTimersByTime(1000);
    expect((await screen.frame()).at(-1)).toBe(LESS);
    await screen.click(33, 8);
    expect(namesIn(await screen.frame())).toEqual(namesIn(closed));
    screen.destroy();
  });

  test('shows the subagents of the new session after a change of the session tab, with a closed list', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const other = ['six', 'seven', 'eight', 'nine', 'ten'];
    const screen = await openAgents({
      sessions: () => ({ ses_1: '/srv/app', ses_2: '/srv/app' }),
      tree: () => ({
        ...named('one', 'two', 'three', 'four', 'five'),
        ...Object.fromEntries(
          Object.entries(named(...other)).map(([id, fields]) => [
            id,
            { ...fields, parentID: 'ses_2' },
          ]),
        ),
      }),
      sessionID,
    });
    await screen.frame();
    await screen.click(33, 7);
    expect((await screen.frame()).at(-1)).toBe(LESS);
    setSessionID('ses_2');
    expect(namesIn(await screen.frame())).toEqual(['six', 'seven', 'eight', 'nine', MORE]);
    screen.destroy();
  });
});

describe('a click on a subagent', () => {
  test('opens the session of the subagent, also of a nested one', async () => {
    const screen = await openAgents({ tree: pair });
    await screen.frame();
    await screen.click(6, 3);
    await screen.click(30, 4);
    expect(screen.opened).toEqual([
      { type: 'session', sessionID: 'ses_a' },
      { type: 'session', sessionID: 'ses_b' },
    ]);
    screen.destroy();
  });

  test('does nothing with the right button, on the group row, and on `nothing running`', async () => {
    const [shown, setShown] = createSignal(pair());
    const screen = await openAgents({ tree: shown });
    const before = await screen.frame();
    await screen.click(6, 3, MouseButtons.RIGHT);
    await screen.click(6, 2);
    expect(await screen.frame()).toEqual(before);
    setShown({});
    await screen.frame();
    await screen.click(6, 2);
    expect(await screen.frame()).toEqual(NOTHING);
    expect(screen.opened).toEqual([]);
    screen.destroy();
  });

  test('has the row background only while the pointer is on the row, and keeps the color of each text', async () => {
    const screen = await openAgents({ tree: pair });
    await screen.frame();
    const { base, muted } = theme.text;
    // Gives the rows that have the row background: the group row, and the 2 subagents below it.
    const highlighted = async (): Promise<ReadonlyArray<number>> => {
      await screen.frame();
      const colors = [screen.fg(2, 5), screen.fg(3, 5), screen.fg(4, 7), screen.fg(3, 30)];
      expect(colors).toEqual([muted, base, base, muted]);
      return [2, 3, 4].filter((row) => screen.bg(row, 30)?.equals(theme.rowBackground));
    };
    expect(await highlighted()).toEqual([]);
    await screen.point(30, 3);
    expect(await highlighted()).toEqual([3]);
    await screen.point(2, 4);
    expect(await highlighted()).toEqual([4]);
    await screen.point(6, 2);
    expect(await highlighted()).toEqual([]);
    screen.destroy();
  });
});
