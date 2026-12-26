import { MouseButtons } from '@opentui/core/testing';
import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { SessionMessage } from '../src/host.ts';
import type { SessionFields } from './fake-host.ts';
import { revertWith } from './fake-host.ts';
import { DONE, FAILED, OFF } from './glyphs.ts';
import { heldBackRequests } from './held-back.ts';
import { ended, user } from './messages.ts';
import type { Tree } from './open-agents.tsx';
import {
  workRow,
  endedRow,
  endedSubagent,
  groupRow,
  LESS,
  MORE,
  NOTHING,
  NOW,
  openAgents,
  shell,
  starts,
  shellGroupRow,
  subagent,
  title,
  fixClock,
} from './open-agents.tsx';
import { theme } from './render.ts';

type Setup = NonNullable<Parameters<typeof openAgents>[0]> & { readonly tree: () => Tree };

// Draws the Sidebar while nothing runs. The main session has 1 `subagent` call for each subagent of the tree.
const openEnded = async ({ tree, messages, ...rest }: Setup): ReturnType<typeof openAgents> =>
  await openAgents({
    tree,
    running: () => [],
    messages: () => ({ ses_1: [starts(...Object.keys(tree()))], ...messages?.() }),
    ...rest,
  });

// Ended subagents with the names, from the newest to the oldest end.
const named = (...names: ReadonlyArray<string>): Tree =>
  Object.fromEntries(
    names
      .map((name, index) => [`ses_${name}`, endedSubagent(name, index * 10)] as const)
      .toReversed(),
  );

// The names in the open list below `nothing running`.
const namesIn = (frame: ReadonlyArray<string>): ReadonlyArray<string> =>
  frame.slice(5).map((row) => row.replace(/^ *\S+ +(\S+) +explore.*$/, '$1'));

// The row that opens the list when nothing runs.
const ROW = 4;

fixClock();

describe('the ended subagents', () => {
  const example: Tree = {
    readme: endedSubagent('Rewrite the README', 40, {
      agent: 'general',
      seconds: 12,
      outcome: 'interrupted',
    }),
    windows: endedSubagent('Check the Windows paths', 20, { seconds: 34, outcome: 'failed' }),
    config: endedSubagent('Find the config loader', 30, { seconds: 48 }),
    compare: endedSubagent('Compare the two parsers', 10, { agent: 'general', seconds: 191 }),
  };

  test('shows the example of the spec, with the newest end first', async () => {
    const screen = await openEnded({
      tree: () => example,
    });
    expect(await screen.frame()).toEqual([...NOTHING, '', endedRow('4 ended · 1 failed')]);
    const { muted, faint, feedback } = theme.text;
    const colors = (row: number, ...columns: ReadonlyArray<number>): ReadonlyArray<unknown> =>
      columns.map((column) => screen.fg(row, column));
    expect(colors(ROW, 2, 8, 10, 19, 36)).toEqual([
      muted,
      muted,
      feedback.error.base,
      feedback.error.base,
      muted,
    ]);
    await screen.click(6, ROW);
    expect((await screen.frame()).slice(ROW)).toEqual([
      endedRow('4 ended · 1 failed', '−'),
      `  ${DONE}  Compare the tw… general · 3m 11s`,
      `  ${FAILED}  Check the Windows… explore · 34s`,
      `  ${DONE}  Find the config l… explore · 48s`,
      `  ${OFF}  Rewrite the README general · 12s`,
    ]);
    expect(colors(5, 2, 5, 21, 36)).toEqual([feedback.success.base, muted, muted, muted]);
    expect(colors(6, 2, 5, 36)).toEqual([feedback.error.base, muted, muted]);
    expect(colors(8, 2, 5, 36)).toEqual([faint, muted, muted]);
    await screen.click(36, ROW);
    expect(await screen.frame()).toEqual([...NOTHING, '', endedRow('4 ended · 1 failed')]);
    screen.destroy();
  });

  test('shows no failed count with no failure', async () => {
    const tree = named('one', 'two');
    const screen = await openEnded({ tree: () => tree });
    expect((await screen.frame())[ROW]).toBe(endedRow('2 ended'));
    screen.destroy();
  });

  test('shows no row for a session with no outcome', async () => {
    const screen = await openEnded({
      tree: () => ({
        ses_a: subagent('Never', 'explore', 9, { time: { created: NOW - 9000 } }),
        // The opencode server stopped during the first run.
        ses_b: subagent('Lost', 'explore', 9),
      }),
    });
    expect(await screen.frame()).toEqual(NOTHING);
    screen.destroy();
  });

  test('is below the running subagents after a blank row', async () => {
    const tree = {
      ses_a: subagent('Works', 'explore', 3),
      ses_b: endedSubagent('Nested', 5, { parentID: 'ses_a' }),
    };
    const screen = await openEnded({ tree: () => tree, running: () => ['ses_a'] });
    await screen.frame();
    await screen.click(6, 5);
    expect(await screen.frame()).toEqual([
      title('1 running'),
      '',
      groupRow(1),
      workRow('Works', 'explore  3s'),
      '',
      endedRow('1 ended', '−'),
      workRow('Nested', 'explore · 10s', DONE),
    ]);
    screen.destroy();
  });

  test('is below the background shells after a blank row', async () => {
    const screen = await openEnded({
      tree: () => named('one'),
      jobs: () => [shell('bun test', 5)],
    });
    expect(await screen.frame()).toEqual([
      title('1 running'),
      '',
      shellGroupRow(1),
      workRow('bun test', '5s'),
      '',
      endedRow('1 ended'),
    ]);
    screen.destroy();
  });

  test('shows no time and no agent name when opencode does not give them', async () => {
    const screen = await openEnded({
      tree: () => ({
        ses_a: { parentID: 'ses_1', outcome: 'succeeded', time: { idle: NOW - 1000 } },
        ses_b: { ...endedSubagent('Map', 2), agent: undefined },
        ses_c: { ...endedSubagent('Read', 3, { agent: 'security-reviewer' }), time: {} },
      }),
    });
    await screen.frame();
    await screen.click(6, ROW);
    expect((await screen.frame()).slice(5)).toEqual([
      `  ${DONE}  untitled`,
      workRow('Map', '10s', DONE),
      workRow('Read', 'security-…', DONE),
    ]);
    screen.destroy();
  });

  test('shows 4 subagents with no `↓ more`, and opens the full list of 5 with a click', async () => {
    const [tree, setTree] = createSignal(named('one', 'two', 'three', 'four'));
    const screen = await openEnded({ tree });
    await screen.frame();
    await screen.click(6, ROW);
    expect(namesIn(await screen.frame())).toEqual(['one', 'two', 'three', 'four']);
    setTree(named('one', 'two', 'three', 'four', 'five'));
    expect(namesIn(await screen.frame())).toEqual(['one', 'two', 'three', 'four', MORE]);
    await screen.click(33, 9);
    expect(namesIn(await screen.frame())).toEqual(['one', 'two', 'three', 'four', 'five', LESS]);
    screen.destroy();
  });

  test('has a closed list after a change of the session tab', async () => {
    const [sessionID, setSessionID] = createSignal('ses_1');
    const screen = await openEnded({
      sessions: () => ({ ses_1: '/srv/app', ses_2: '/srv/app' }),
      tree: () => ({ ...named('one'), ses_b: endedSubagent('Other', 5, { parentID: 'ses_2' }) }),
      messages: () => ({ ses_1: [starts('ses_one')], ses_2: [starts('ses_b')] }),
      sessionID,
    });
    await screen.frame();
    await screen.click(6, ROW);
    expect(namesIn(await screen.frame())).toEqual(['one']);
    for (const id of ['ses_2', 'ses_1']) {
      setSessionID(id);
      expect(await screen.frame()).toEqual([...NOTHING, '', endedRow('1 ended')]);
    }
    screen.destroy();
  });

  test('opens the session with a left click, and has the main text color only under the pointer', async () => {
    const tree = named('one', 'two');
    const screen = await openEnded({ tree: () => tree });
    await screen.frame();
    await screen.click(6, ROW);
    await screen.frame();
    await screen.point(30, 6);
    await screen.frame();
    const { base, muted } = theme.text;
    expect([screen.fg(5, 5), screen.fg(6, 5), screen.fg(6, 34)]).toEqual([muted, base, muted]);
    await screen.click(30, 6, MouseButtons.RIGHT);
    expect(screen.opened).toEqual([]);
    await screen.click(30, 6);
    expect(screen.opened).toEqual([{ type: 'session', sessionID: 'ses_two' }]);
    screen.destroy();
  });
});

describe('a subagent that ends', () => {
  const FIRST_RUN = { created: NOW - 9000, busy: NOW - 8000 };
  const AGAIN = { created: NOW - 90_000, busy: NOW - 8000, idle: NOW - 60_000 };

  test.each([
    ['its first run', subagent('Map', 'explore', 0, { time: FIRST_RUN }), '8s'],
    ['a later run', subagent('Map', 'explore', 0, { outcome: 'succeeded', time: AGAIN }), '8s'],
    // The first run ended before opencode gave the time of its start.
    ['a very short run', subagent('Map', 'explore', 0, { time: { created: NOW } }), ''],
  ])('moves to the open list immediately after %s', async (_case, before, time) => {
    const other = endedSubagent('Other', 30);
    const [tree, setTree] = createSignal<Tree>({ ses_a: before, ses_b: other });
    const [running, setRunning] = createSignal(['ses_a']);
    const [messages, setMessages] = createSignal<ReadonlyArray<SessionMessage>>(
      [ended(NOW - 60_000, 'succeeded')].slice(before.outcome === undefined ? 1 : 0),
    );
    const screen = await openEnded({ tree, running, messages: () => ({ ses_a: messages() }) });
    await screen.frame();
    await screen.click(6, 5);
    // Like the host, the status and the message change before the fields of the session.
    setRunning([]);
    setMessages((all) => [...all, ended(NOW, 'failed')]);
    const detail = ['explore', time].filter((text) => text !== '').join(' · ');
    const rows = [workRow('Map', detail, FAILED), workRow('Other', 'explore · 10s', DONE)];
    expect(await screen.frame()).toEqual([
      ...NOTHING,
      '',
      endedRow('2 ended · 1 failed', '−'),
      ...rows,
    ]);
    setTree({
      ses_a: {
        ...before,
        outcome: 'failed',
        time: { ...before.time, busy: before.time.busy ?? NOW, idle: NOW },
      },
      ses_b: other,
    });
    expect((await screen.frame())[6]).toBe(rows[1]);
    // The subagent runs again.
    setRunning(['ses_a']);
    const again = await screen.frame();
    expect(again[2]).toBe(groupRow(1));
    expect(again.slice(5)).toEqual([endedRow('1 ended', '−'), rows[1]]);
    screen.destroy();
  });

  test('is no running row when the server stopped during a later run', async () => {
    const screen = await openEnded({
      tree: () => ({ ses_a: subagent('Map', 'explore', 0, { outcome: 'succeeded', time: AGAIN }) }),
      messages: () => ({ ses_a: [ended(NOW - 60_000, 'succeeded')] }),
    });
    await screen.frame();
    await screen.click(6, ROW);
    // The last run has no end, so the row has no time.
    expect(await screen.frame()).toEqual([
      ...NOTHING,
      '',
      endedRow('1 ended', '−'),
      workRow('Map', 'explore', DONE),
    ]);
    screen.destroy();
  });
});

type Messages = ReadonlyArray<SessionMessage>;

// The metadata of a subagent that a Code Mode script started. `id` is the ID of its own session.
const script = (id: string): Partial<SessionFields> => ({
  metadata: { codemodeAgent: { childID: id, structured: false } },
});

const END = NOW - 20_000;
const failed = (fields: Partial<SessionFields> = {}): SessionFields =>
  endedSubagent('Check', 20, { outcome: 'failed', ...fields });
const FAILED_ROW = workRow('Check', 'explore · 10s', FAILED);
// The rows below `1 ended`.
const openRows = async (
  screen: Awaited<ReturnType<typeof openAgents>>,
): Promise<ReadonlyArray<string>> => {
  await screen.frame();
  await screen.click(6, ROW);
  return (await screen.frame()).slice(ROW + 1);
};

describe('the reason of a failure', () => {
  test('shows below the name on 1 row in the error color', async () => {
    const screen = await openEnded({
      tree: () => ({ ses_a: failed() }),
      messages: () => ({
        ses_a: [ended(END, 'failed', '\nRate limit exceeded:\n\nretry after 30 seconds')],
      }),
    });
    expect(await openRows(screen)).toEqual([FAILED_ROW, '     Rate limit exceeded: retry afte…']);
    const { error } = theme.text.feedback;
    expect([screen.fg(6, 5), screen.fg(6, 36)]).toEqual([error.base, error.base]);
    screen.destroy();
  });

  test('shows immediately after the end of the run', async () => {
    const before = ended(NOW - 60_000, 'failed', 'Old error');
    const AGAIN = { created: NOW - 90_000, busy: NOW - 10_000, idle: NOW - 60_000 };
    const [running, setRunning] = createSignal(['ses_a']);
    const [messages, setMessages] = createSignal([before]);
    const [tree, setTree] = createSignal<Tree>({ ses_a: failed({ time: AGAIN }) });
    const screen = await openEnded({ tree, running, messages: () => ({ ses_a: messages() }) });
    await screen.frame();
    setRunning([]);
    setMessages([before, ended(NOW, 'failed', 'New error')]);
    expect(await openRows(screen)).toEqual([FAILED_ROW, '     New error']);
    setTree({ ses_a: failed({ time: { ...AGAIN, idle: NOW + 1 } }) });
    expect((await screen.frame()).slice(ROW + 1)).toEqual([FAILED_ROW, '     New error']);
    screen.destroy();
  });

  test('comes from an older message that the Plugin loaded, with no more requests', async () => {
    const requests = heldBackRequests();
    const screen = await openEnded({
      tree: () => ({ ses_a: failed() }),
      loadMessages: requests.loadMessages,
    });
    expect(await openRows(screen)).toEqual([FAILED_ROW]);
    requests.answer(0, [starts('ses_a')]);
    expect((await screen.frame()).slice(ROW + 1)).toEqual([FAILED_ROW]);
    requests.answer(1, [
      ended(NOW - 60_000, 'failed', 'Old error'),
      ended(END, 'failed', 'New\nerror'),
      user(),
    ]);
    expect((await screen.frame()).slice(ROW + 1)).toEqual([FAILED_ROW, '     New error']);
    // `Skills` and `MCP` also need these 2 requests.
    expect(requests.inputs.map(({ sessionID }) => sessionID)).toEqual(['ses_1', 'ses_a']);
    screen.destroy();
  });

  test('does not show after a failed request, and there is no toast', async () => {
    const screen = await openEnded({
      tree: () => ({ ses_a: failed() }),
      loadMessages: () => Promise.reject(new Error('The server does not answer.')),
    });
    expect(await openRows(screen)).toEqual([FAILED_ROW]);
    expect(screen.toasts).toEqual([]);
    screen.destroy();
  });

  test.each([
    ['only an older run has an error', failed(), [ended(NOW - 60_000, 'failed', 'Old error')]],
    ['the error has no text', failed(), [ended(END, 'failed', ' ')]],
    [
      'the last run is done',
      failed({ outcome: 'succeeded' }),
      [ended(NOW - 60_000, 'failed', 'Old error'), ended(END, 'succeeded')],
    ],
    [
      'the last run stopped',
      failed({ outcome: 'interrupted' }),
      [ended(NOW - 60_000, 'failed', 'Old error'), ended(END, 'interrupted')],
    ],
  ])('does not show when %s', async (_case, fields, messages) => {
    const screen = await openEnded({
      tree: () => ({ ses_a: fields }),
      messages: () => ({ ses_a: messages }),
    });
    expect(await openRows(screen)).toHaveLength(1);
    screen.destroy();
  });

  test('does not count for the limit of 4 subagents, and opens the session with a left click', async () => {
    const names = ['one', 'two', 'three', 'four', 'five'];
    const screen = await openEnded({
      tree: () => Object.fromEntries(names.map((name) => [`ses_${name}`, failed({ title: name })])),
      messages: () =>
        Object.fromEntries(names.map((name) => [`ses_${name}`, [ended(END, 'failed', 'Error')]])),
    });
    const rows = await openRows(screen);
    expect(rows).toHaveLength(9);
    expect(rows.filter((text) => text === '     Error')).toHaveLength(4);
    expect(rows[8]).toBe(MORE);
    await screen.click(20, 8);
    expect(screen.opened).toEqual([{ type: 'session', sessionID: 'ses_two' }]);
    screen.destroy();
  });

  test.each([
    ['a subagent', {}],
    ['a subagent of a Code Mode script', script('ses_a')],
  ])('stays after opencode drops the messages of %s', async (_case, fields) => {
    const [held, setHeld] = createSignal<Messages>([ended(END, 'failed', 'Error')]);
    const [sessionID, setSessionID] = createSignal('ses_1');
    const requests = heldBackRequests();
    const screen = await openAgents({
      sessions: () => ({ ses_1: '/srv/app', ses_2: '/srv/app' }),
      tree: () => ({ ses_a: failed(fields) }),
      running: () => [],
      messages: () => ({
        ses_1: 'metadata' in fields ? [user()] : [starts('ses_a')],
        ses_a: held(),
      }),
      loadMessages: requests.loadMessages,
      sessionID,
    });
    await screen.frame();
    setSessionID('ses_2');
    await screen.frame();
    setHeld([]);
    await screen.frame();
    setSessionID('ses_1');
    expect(await openRows(screen)).toEqual([FAILED_ROW, '     Error']);
    screen.destroy();
  });
});

type Reverted = Awaited<ReturnType<typeof openAgents>> & {
  readonly requests: ReturnType<typeof heldBackRequests>;
  readonly setRevert: (messageID: string | undefined) => void;
  // A new prompt completes the revert of `to`.
  readonly complete: (to: string, left: Messages) => void;
  // The text of the row of the ended subagents, or undefined when it does not show.
  readonly row: () => Promise<string | undefined>;
};

// Draws the main session with the messages that opencode holds. The test answers each request.
async function openHeld(
  tree: Tree,
  held: Readonly<Record<string, Messages>>,
  running: ReadonlyArray<string> = [],
): Promise<Reverted> {
  const [messages, setMessages] = createSignal(held);
  const [revert, setRevert] = createSignal<string>();
  const requests = heldBackRequests();
  const screen = await openAgents({
    tree: () => tree,
    running: () => running,
    messages,
    reverts: () => ({ ses_1: revert() }),
    loadMessages: requests.loadMessages,
  });
  await screen.frame();
  return {
    ...screen,
    requests,
    setRevert: revertWith(screen, setRevert),
    complete: (to, left) => {
      setMessages((all) => ({ ...all, ses_1: left }));
      setRevert(undefined);
      screen.completeRevert({ sessionID: 'ses_1', to });
    },
    row: async () =>
      (await screen.frame())
        .find((row) => row.includes(' ended'))
        ?.trim()
        .replace(/ +[+−]$/, ''),
  };
}

describe('a revert', () => {
  const tree: Tree = {
    ses_a: endedSubagent('Old', 30),
    ses_b: endedSubagent('New', 10, { outcome: 'failed' }),
    ses_c: endedSubagent('Nested', 12, { parentID: 'ses_b' }),
    ses_d: subagent('Works', 'explore', 9),
  };
  const first = starts('ses_a');
  const second = starts('ses_b', 'ses_d');
  const all = { ses_1: [first, second], ses_b: [starts('ses_c')] };

  test('hides the ended subagents of the reverted messages, and shows them after a cancel', async () => {
    const screen = await openHeld(tree, all, ['ses_d']);
    expect(await screen.row()).toBe('3 ended · 1 failed');
    screen.setRevert(second.id);
    expect(await screen.row()).toBe('1 ended');
    expect((await screen.frame())[3]).toBe(workRow('Works', 'explore  9s'));
    screen.setRevert(undefined);
    expect(await screen.row()).toBe('3 ended · 1 failed');
    screen.destroy();
  });

  test.each([
    ['a later message', second.id, [first], '1 ended'],
    ['the first message', first.id, [], undefined],
  ])('of %s hides the subagents also after a new prompt', async (_case, to, left, expected) => {
    const screen = await openHeld(tree, all);
    screen.requests.answer(0, all.ses_1);
    await screen.frame();
    screen.setRevert(to);
    expect(await screen.row()).toBe(expected);
    screen.complete(to, [...left, user('msg_new')]);
    // The Plugin can load the history again, and the answer did not arrive.
    expect(await screen.row()).toBe(expected);
    screen.destroy();
  });

  test.each(['before the history loads again', 'after the request for the history fails'])(
    'hides the subagents after a fold, %s',
    async (when) => {
      const both = { ses_a: endedSubagent('Old', 30), ses_b: failed() };
      const call = starts('ses_a', 'ses_b');
      const screen = await openHeld(both, { ses_1: [call] });
      screen.requests.answer(0, [call]);
      await screen.frame();
      screen.setRevert(call.id);
      await screen.frame();
      screen.complete(call.id, [user('msg_new')]);
      await screen.frame();
      const { inputs, fail } = screen.requests;
      const again = inputs.findLastIndex(({ sessionID }) => sessionID === 'ses_1');
      expect(again).toBeGreaterThan(0);
      if (when.startsWith('after')) {
        fail(again);
      }
      expect(await screen.frame()).toEqual(NOTHING);
      await screen.click(3, 0);
      expect((await screen.frame()).join('')).not.toContain(FAILED);
      await screen.click(3, 0);
      expect(await screen.frame()).toEqual(NOTHING);
      screen.destroy();
    },
  );

  test('that completed before a resume hides the subagents after the history is complete', async () => {
    const screen = await openHeld(tree, { ses_1: [first] });
    // While the history is not complete, a subagent with no known call shows.
    expect(await screen.row()).toBe('3 ended · 1 failed');
    screen.requests.answer(0, [first]);
    expect(await screen.row()).toBe('1 ended');
    screen.destroy();
  });

  test('does not hide a subagent of a Code Mode script', async () => {
    const screen = await openHeld(
      {
        ses_a: endedSubagent('Script', 5, script('ses_a')),
        // A subagent of the script has the metadata of its parent.
        ses_b: endedSubagent('Nested', 6, { parentID: 'ses_a', ...script('ses_a') }),
        ses_c: endedSubagent('Removed', 7, script('ses_x')),
      },
      { ses_1: [user('msg_1')], ses_a: [starts('ses_b')] },
    );
    screen.requests.answer(0, [user('msg_1')]);
    expect(await screen.row()).toBe('2 ended');
    screen.setRevert('msg_1');
    expect(await screen.row()).toBe('2 ended');
    screen.destroy();
  });
});

describe('a nested subagent that opencode does not have', () => {
  const direct = endedSubagent('Direct', 5);
  const nested = { ses_b: endedSubagent('Nested', 6, { parentID: 'ses_a' }) };
  const messages = { ses_1: [starts('ses_a')], ses_a: [starts('ses_b')] };

  test('shows after 1 request, also a subagent below it', async () => {
    const [tree, setTree] = createSignal<Tree>({
      ses_a: direct,
      ses_c: subagent('Deep', 'explore', 3, { parentID: 'ses_b' }),
    });
    const asked: Array<string> = [];
    const screen = await openAgents({
      tree,
      running: () => ['ses_c'],
      messages: () => messages,
      syncSession: async (id) => {
        asked.push(id);
        await Promise.resolve();
        setTree((all) => ({ ...all, ...nested }));
      },
    });
    await screen.frame();
    const frame = await screen.frame();
    expect(frame[3]).toBe(workRow('Deep', 'explore  3s'));
    expect(frame[5]).toBe(endedRow('2 ended'));
    expect(asked).toEqual(['ses_b']);
    screen.destroy();
  });

  test('gives no toast and no second request after a failed request', async () => {
    const asked: Array<string> = [];
    const [held, setHeld] = createSignal(messages);
    const screen = await openAgents({
      tree: () => ({ ses_a: direct }),
      running: () => [],
      messages: held,
      syncSession: async (id) => {
        asked.push(id);
        await Promise.reject(new Error('Not found'));
      },
    });
    await screen.frame();
    setHeld({ ...messages, ses_1: [...messages.ses_1, starts('ses_b')] });
    await screen.frame();
    // opencode hides the Sidebar and shows it again.
    screen.show(false);
    await screen.frame().catch(() => undefined);
    screen.show(true);
    expect((await screen.frame())[ROW]).toBe(endedRow('1 ended'));
    expect(asked).toEqual(['ses_b']);
    expect(screen.toasts).toEqual([]);
    screen.destroy();
  });
});
