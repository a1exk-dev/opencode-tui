import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import { ListRow } from '../src/parts/list-row.tsx';
import { drawSidebar } from './draw-sidebar.tsx';
import { theme } from './render.ts';

const { base, muted, feedback } = theme.text;
const accent = theme.hue.accent[500];

// A Sidebar plugin whose body is one list row. The row has 28 columns, and the mark takes 3 of them.
const withRow = (row: () => JSX.Element) => ({ id: 'mcp', title: 'MCP', render: row });

describe('ListRow', () => {
  test('draws the mark, then the name, and the detail at the right edge, each in its color', async () => {
    const d = await drawSidebar([
      withRow((): JSX.Element => (
        <ListRow
          mark="done"
          name={{ text: 'github', color: base }}
          detail={{ text: '12 tools', color: muted }}
        />
      )),
    ]);
    expect((await d.frame())[2]).toBe('  \u{F0133}  github           12 tools');
    expect([d.fg(2, 2), d.fg(2, 5), d.fg(2, 22)]).toEqual([feedback.success.base, base, muted]);
    d.destroy();
  });

  test('cuts the end of a long name and keeps the detail complete', async () => {
    const d = await drawSidebar([
      withRow((): JSX.Element => (
        <ListRow
          mark="done"
          name={{ text: 'a server with a long name', color: base }}
          detail={{ text: '12 tools', color: muted }}
        />
      )),
    ]);
    expect((await d.frame())[2]).toBe('  \u{F0133}  a server with a… 12 tools');
    d.destroy();
  });

  test.each([
    ['fits', 'a server with 25 columns.', 'a server with 25 columns.'],
    ['is too long', 'a server with 26 columns..', 'a server with 26 columns…'],
  ])('gives its full width to a name that %s when it has no detail', async (_case, text, drawn) => {
    const d = await drawSidebar([
      withRow((): JSX.Element => <ListRow mark="done" name={{ text, color: base }} />),
    ]);
    expect((await d.frame())[2]).toBe(`  \u{F0133}  ${drawn}`);
    d.destroy();
  });

  // Each of these characters has 2 columns. The name has 16 columns, so 1 column stays empty before `…`.
  test.each([
    ['short', '設定サーバー', '設定サーバー     12 tools'],
    ['long', '設定サーバーの長い名前', '設定サーバーの…  12 tools'],
  ])('counts the columns of a %s name with wide characters', async (_case, text, drawn) => {
    const d = await drawSidebar([
      withRow((): JSX.Element => (
        <ListRow
          mark="done"
          name={{ text, color: base }}
          detail={{ text: '12 tools', color: muted }}
        />
      )),
    ]);
    expect((await d.frame())[2]).toBe(`  \u{F0133}  ${drawn}`);
    d.destroy();
  });

  test('keeps a name with a line break in 1 row', async () => {
    const d = await drawSidebar([
      withRow((): JSX.Element => (
        <ListRow mark="done" name={{ text: 'bun test\n\tbun lint', color: base }} />
      )),
    ]);
    expect((await d.frame()).slice(2)).toEqual(['  \u{F0133}  bun test bun lint']);
    d.destroy();
  });

  test('draws a line break in the detail as a space', async () => {
    const d = await drawSidebar([
      withRow((): JSX.Element => (
        <ListRow
          mark="done"
          name={{ text: 'github', color: base }}
          detail={{ text: '12\ntools', color: muted }}
        />
      )),
    ]);
    expect((await d.frame()).slice(2)).toEqual(['  \u{F0133}  github           12 tools']);
    d.destroy();
  });

  test('gives its full width to the name when the text of the detail is empty', async () => {
    const d = await drawSidebar([
      withRow((): JSX.Element => (
        <ListRow
          mark="done"
          name={{ text: 'a server with 25 columns.', color: base }}
          detail={{ text: '', color: muted }}
        />
      )),
    ]);
    expect((await d.frame())[2]).toBe('  \u{F0133}  a server with 25 columns.');
    d.destroy();
  });

  test('draws a glyph and a color of the Sidebar plugin, and the new texts when a signal changes', async () => {
    const [name, setName] = createSignal('build');
    const [detail, setDetail] = createSignal('9s');
    const d = await drawSidebar([
      withRow((): JSX.Element => (
        <ListRow
          mark={{ glyph: '★', color: accent }}
          name={{ text: name(), color: muted }}
          detail={{ text: detail(), color: accent }}
        />
      )),
    ]);
    expect((await d.frame())[2]).toBe('  ★  build                  9s');
    expect([d.fg(2, 2), d.fg(2, 5), d.fg(2, 28)]).toEqual([accent, muted, accent]);
    setName('build the full package');
    setDetail('10m 12s');
    expect((await d.frame())[2]).toBe('  ★  build the full p… 10m 12s');
    d.destroy();
  });

  test('draws 3 details complete, each in its color, and cuts the end of the name', async () => {
    const d = await drawSidebar([
      withRow((): JSX.Element => (
        <ListRow
          mark="done"
          name={{ text: 'issue_search', color: base }}
          detail={[
            { text: '@dev', color: muted },
            { text: '1 failed', color: feedback.error.base },
            { text: '×3', color: accent },
          ]}
        />
      )),
    ]);
    expect((await d.frame())[2]).toBe('  \u{F0133}  issue… @dev  1 failed  ×3');
    expect([d.fg(2, 12), d.fg(2, 18), d.fg(2, 28)]).toEqual([muted, feedback.error.base, accent]);
    d.destroy();
  });

  test('gives no column to an empty text between the details', async () => {
    const d = await drawSidebar([
      withRow((): JSX.Element => (
        <ListRow
          mark="done"
          name={{ text: 'search_issues', color: base }}
          detail={[
            { text: '', color: muted },
            { text: 'failed', color: feedback.error.base },
            { text: '', color: muted },
            { text: '+', color: muted },
            { text: '', color: muted },
          ]}
        />
      )),
    ]);
    expect((await d.frame())[2]).toBe('  \u{F0133}  search_issues   failed  +');
    d.destroy();
  });

  test('gives its full width to the name when each detail is empty', async () => {
    const d = await drawSidebar([
      withRow((): JSX.Element => (
        <ListRow
          mark="done"
          name={{ text: 'a server with 25 columns.', color: base }}
          detail={[
            { text: '', color: muted },
            { text: '', color: muted },
          ]}
        />
      )),
    ]);
    expect((await d.frame())[2]).toBe('  \u{F0133}  a server with 25 columns.');
    d.destroy();
  });

  test('starts at its left edge with no mark, and keeps the indent of the Sidebar plugin', async () => {
    const d = await drawSidebar([
      withRow((): JSX.Element => (
        <>
          <ListRow name={{ text: 'a tool with 28 columns......', color: muted }} />
          <box width="100%" paddingLeft={3}>
            <ListRow
              name={{ text: 'a tool with a long name', color: muted }}
              detail={{ text: '×3', color: accent }}
            />
          </box>
        </>
      )),
    ]);
    expect((await d.frame()).slice(2)).toEqual([
      '  a tool with 28 columns......',
      '     a tool with a long na… ×3',
    ]);
    expect([d.fg(2, 2), d.fg(3, 5), d.fg(3, 28)]).toEqual([muted, muted, accent]);
    d.destroy();
  });

  test('gives the main text color to a name as a string, and the muted color to each other string', async () => {
    const d = await drawSidebar([
      withRow((): JSX.Element => (
        <>
          <ListRow lead="└ " mark="done" name="github" detail="12 tools" />
          <ListRow name="gitlab" detail={['@dev', { text: '×3', color: accent }]} />
        </>
      )),
    ]);
    expect((await d.frame()).slice(2)).toEqual([
      '  └ \u{F0133}  github         12 tools',
      '  gitlab              @dev  ×3',
    ]);
    expect([d.fg(2, 2), d.fg(2, 7), d.fg(2, 22)]).toEqual([muted, base, muted]);
    expect([d.fg(3, 2), d.fg(3, 22), d.fg(3, 28)]).toEqual([base, muted, accent]);
    d.destroy();
  });
});
