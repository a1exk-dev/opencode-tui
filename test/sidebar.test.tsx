import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import type { Folded } from '../src/sidebar/fold-state.ts';
import { Sidebar } from '../src/sidebar/sidebar.tsx';
import type { StubPlugin } from './draw-sidebar.tsx';
import { body, drawSidebar, fromStub, Pass } from './draw-sidebar.tsx';
import { drawColors, drawFrame, theme } from './render.ts';

describe('Sidebar', () => {
  test('draws the blank rows around the body in the main text color of the opencode theme', async () => {
    const plugins: Array<StubPlugin> = [{ id: 'todo', title: 'Todo', render: body('task row') }];
    const { rows, fg } = await drawColors(
      (): JSX.Element => (
        <Sidebar
          path="~"
          git={undefined}
          plugins={plugins.map(fromStub)}
          folded={() => false}
          onToggle={() => undefined}
          theme={theme}
          animations={() => true}
          provider={Pass}
        />
      ),
      { width: 30, height: 8 },
    );
    expect(rows.slice(4, 8)).toEqual(['▼ Todo:', '', '  task row', '']);
    expect([fg(5, 0), fg(7, 0)]).toEqual([theme.text.base, theme.text.base]);
  });

  test('draws no row below the Header with no Sidebar plugin', async () => {
    const d = await drawSidebar([]);
    expect(await d.frame()).toEqual(['']);
    d.destroy();
  });

  test('draws the title rows with the fold markers, the count when expanded, and the summary when folded', async () => {
    const plugins: Array<StubPlugin> = [
      {
        id: 'todo',
        title: 'Todo',
        render: body('task row'),
        count: () => '2/5',
        summary: () => '3 left',
      },
      {
        id: 'mcp',
        title: 'MCP',
        render: body('server row'),
        count: () => '3',
        summary: () => '3 active',
      },
    ];
    const d = await drawSidebar(plugins, { folded: () => ({ mcp: true }) });
    expect(await d.frame()).toEqual([
      '▼ Todo:                    2/5',
      '',
      '  task row',
      '',
      '──────────────────────────────',
      '▶\uFE0E MCP:                3 active',
    ]);
    d.destroy();
  });

  test('draws the error of a Sidebar plugin that throws, and the next Sidebar plugin still draws', async () => {
    const plugins: Array<StubPlugin> = [
      {
        id: 'broken',
        title: 'Broken',
        render: (): JSX.Element => {
          throw new Error('no data');
        },
      },
      { id: 'todo', title: 'Todo', render: body('task row') },
    ];
    const d = await drawSidebar(plugins);
    expect(await d.frame()).toEqual([
      '▼ Broken:',
      '',
      '  Error: no data',
      '',
      '──────────────────────────────',
      '▼ Todo:',
      '',
      '  task row',
    ]);
    d.destroy();
  });

  test('draws the error of a Sidebar plugin whose count throws, and the next Sidebar plugin still draws', async () => {
    const plugins: Array<StubPlugin> = [
      {
        id: 'broken',
        title: 'Broken',
        render: body('task row'),
        count: (): string => {
          throw new Error('no count');
        },
      },
      { id: 'todo', title: 'Todo', render: body('task row') },
    ];
    const d = await drawSidebar(plugins);
    expect(await d.frame()).toEqual([
      '▼ Broken:',
      '',
      '  Error: no count',
      '',
      '──────────────────────────────',
      '▼ Todo:',
      '',
      '  task row',
    ]);
    d.destroy();
  });

  test('draws a blank row after the body of the last expanded Sidebar plugin', async () => {
    const frame = await drawFrame(
      (): JSX.Element => (
        <box>
          <Sidebar
            path="~"
            git={undefined}
            plugins={[fromStub({ id: 'todo', title: 'Todo', render: body('task row') })]}
            folded={() => false}
            onToggle={() => undefined}
            theme={theme}
            animations={() => true}
            provider={Pass}
          />
          <text>below</text>
        </box>
      ),
      { width: 30, height: 10 },
    );
    expect(
      frame
        .trimEnd()
        .split('\n')
        .slice(4)
        .map((row) => row.trimEnd()),
    ).toEqual(['▼ Todo:', '', '  task row', '', 'below']);
  });

  test('calls onToggle with the new fold state on a left click anywhere on the title row', async () => {
    const calls: Array<[string, boolean]> = [];
    const plugins: Array<StubPlugin> = [
      { id: 'todo', title: 'Todo', render: body('task row') },
      { id: 'mcp', title: 'MCP', render: body('server row') },
    ];
    const d = await drawSidebar(plugins, {
      folded: () => ({ mcp: true }),
      onToggle: (id, next) => calls.push([id, next]),
    });
    await d.frame();
    await d.click(0, 0);
    await d.click(25, 5);
    expect(calls).toEqual([
      ['todo', true],
      ['mcp', false],
    ]);
    d.destroy();
  });

  test('folds a Sidebar plugin when the folded signal changes', async () => {
    const [folded, setFolded] = createSignal<Folded>({});
    const d = await drawSidebar([{ id: 'todo', title: 'Todo', render: body('task row') }], {
      folded,
    });
    expect(await d.frame()).toEqual(['▼ Todo:', '', '  task row']);
    setFolded({ todo: true });
    expect(await d.frame()).toEqual(['▶\uFE0E Todo:']);
    d.destroy();
  });

  test('keeps the open list of each Sidebar plugin when the sequence changes', async () => {
    const list: StubPlugin = {
      id: 'todo',
      title: 'Todo',
      render: (): JSX.Element => {
        const [open, setOpen] = createSignal(false);
        return <text onMouseDown={() => setOpen(true)}>{open() ? 'open' : 'closed'}</text>;
      },
    };
    const other: StubPlugin = { id: 'mcp', title: 'MCP', render: body('server row') };
    const [plugins, setPlugins] = createSignal([list, other]);
    const d = await drawSidebar(plugins);
    expect((await d.frame())[2]).toBe('  closed');
    await d.click(3, 2);
    setPlugins([other, list]);
    expect(await d.frame()).toEqual([
      '▼ MCP:',
      '',
      '  server row',
      '',
      '──────────────────────────────',
      '▼ Todo:',
      '',
      '  open',
    ]);
    d.destroy();
  });
});
