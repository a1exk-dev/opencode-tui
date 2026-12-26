import { RGBA } from '@opentui/core';
import { createSignal } from 'solid-js';
import { expect, onTestFinished, test } from 'vitest';
import type { Host } from '../src/host.ts';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { executed } from './mcp-calls.ts';
import { callReply, skillCall, todoCall } from './messages.ts';
import { endedSubagent, fixClock, shell, starts, subagent } from './open-agents.tsx';
import { servers } from './open-mcp.tsx';
import type { Screen } from './open-sidebar.tsx';
import { openSidebar } from './open-sidebar.tsx';
import { hostTheme, theme } from './render.ts';

const APP = '/srv/app';
const WIDTH = 37;

fixClock();

// Draws the full Sidebar with 1 or more items in each Sidebar plugin.
async function openFull(current: () => Host['theme'] = () => hostTheme): Promise<Screen> {
  const fake = fakeHost({
    theme: current,
    tree: () => ({
      ses_a: subagent('Map', 'explore', 50),
      ses_b: subagent('Read', 'explore', 40, { parentID: 'ses_a' }),
      ses_c: endedSubagent('Check', 10, { outcome: 'failed' }),
    }),
    statuses: () => ({ ses_a: 'running', ses_b: 'running' }),
    jobs: () => [shell('npm test', 5)],
    messages: () => ({
      ses_1: [
        callReply('msg_todo', todoCall([{ content: 'Write', status: 'pending' }])),
        callReply('msg_skill', skillCall('commit')),
        executed('msg_mcp', 'github.get_file'),
        starts('ses_a', 'ses_c'),
      ],
    }),
    mcpServers: () => ({ [APP]: servers('github', 'linear') }),
  });
  const { git } = fakeGit({ [APP]: { status: '# branch.head main\n# stash 2\n' } });
  const screen = await openSidebar(fake, git, { width: WIDTH });
  onTestFinished(screen.destroy);
  return screen;
}

// The rows that have the color as their background. The items of a Sidebar plugin start in column 2.
const rowsWith = async (screen: Screen, color: RGBA): Promise<ReadonlyArray<string>> =>
  (await screen.frame()).filter((_row, y) =>
    [2, WIDTH - 1].every((x) => screen.bg(y, x)?.equals(color)),
  );

// The title of a Sidebar plugin, or the name of an item.
const nameOf = (row: string): string | undefined => /[a-z]\w*(?: [\w&]+)*/iu.exec(row)?.[0];

test('only a title row and the row of a subagent or a shell have the background below the pointer', async () => {
  const screen = await openFull();
  const ended = (await screen.frame()).findIndex((row) => row.includes('1 ended'));
  await screen.click(3, ended);
  const reactions: Array<ReadonlyArray<string | undefined>> = [];
  for (const y of (await screen.frame()).keys()) {
    await screen.point(3, y);
    const rows = await rowsWith(screen, theme.rowBackground);
    if (rows.length > 0) {
      reactions.push(rows.map(nameOf));
    }
  }
  expect(reactions).toEqual([
    ['Context'],
    ['Speed'],
    ['Todo'],
    ['Skills'],
    ['MCP'],
    ['Agents & shells'],
    ['Map'],
    ['Read'],
    ['npm test'],
    ['Check'],
  ]);
});

test('the marker and the title have the main text color below the pointer', async () => {
  const screen = await openFull();
  const y = (await screen.frame()).findIndex((row) => row.includes('Todo'));
  const colors = async (): Promise<ReadonlyArray<RGBA | undefined>> => {
    await screen.frame();
    return [screen.fg(y, 0), screen.fg(y, 2), screen.fg(y, WIDTH - 1)];
  };
  const { base, muted } = theme.text;
  expect(await colors()).toEqual([muted, base, muted]);
  await screen.point(20, y);
  expect(await colors()).toEqual([base, base, muted]);
  await screen.point(20, y + 1);
  expect(await colors()).toEqual([muted, base, muted]);
});

test('the background changes with the opencode theme', async () => {
  const [current, setCurrent] = createSignal(hostTheme);
  const screen = await openFull(current);
  const rows = await screen.frame();
  for (const name of ['Todo', 'npm test']) {
    setCurrent(hostTheme);
    await screen.point(
      3,
      rows.findIndex((row) => row.includes(name)),
    );
    expect((await rowsWith(screen, theme.rowBackground)).map(nameOf)).toEqual([name]);
    const max = RGBA.fromHex('#553311');
    const { background } = hostTheme;
    setCurrent({
      ...hostTheme,
      background: { ...background, raised: { ...background.raised, max } },
    });
    expect((await rowsWith(screen, max)).map(nameOf)).toEqual([name]);
  }
});
