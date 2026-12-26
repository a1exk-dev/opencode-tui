import type { Plugin } from '@opencode/plugin/tui';
import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { describe, expect, test } from 'vitest';
import pkg from '../package.json' with { type: 'json' };
import type { SlotClaim as Claim } from '../src/host.ts';
import plugin, { start } from '../src/tui.tsx';
import { fakeGit } from './fake-git.ts';
import { fakeHost, findClaim, STORAGE_SEGMENT } from './fake-host.ts';
import { GEAR } from './glyphs.ts';
import { drawColors, drawFrame, theme } from './render.ts';

// The entry test has no Plugin Context, so each Sidebar plugin draws with no provider.
function Pass(props: { readonly children: JSX.Element }): JSX.Element {
  return props.children;
}

const placement = (claim: Claim): string =>
  Object.entries(claim)
    .filter(([key]) => key !== 'render')
    .map(([key, path]) => `${key} ${String(path)}`)
    .join();

describe('the Plugin entry', () => {
  test('has the id a1exk-dev.opencode-status-sidebar', () => {
    const definition: Plugin.Definition = plugin;
    expect(definition.id).toBe('a1exk-dev.opencode-status-sidebar');
  });

  test('has an id that the host accepts in a storage file name', () => {
    expect(plugin.id).toMatch(STORAGE_SEGMENT);
  });

  test('claims replace on sidebar.content and sidebar.footer with no options', () => {
    const { host, claims } = fakeHost();
    start(host, Pass, fakeGit().git);
    expect(claims.map(placement)).toEqual(['replace sidebar.content', 'replace sidebar.footer']);
  });

  test.each([
    ['replace', ['replace sidebar.content', 'replace sidebar.footer']],
    ['append', ['append sidebar.content', 'append sidebar.footer']],
  ])('claims the sidebar slots for sidebarMode %o', (sidebarMode, expected) => {
    const { host, claims } = fakeHost({ options: { sidebarMode } });
    start(host, Pass, fakeGit().git);
    expect(claims.map(placement)).toEqual(expected);
  });

  test('shows no toast on the first setup', () => {
    const { host, toasts } = fakeHost();
    start(host, Pass, fakeGit().git);
    expect(toasts).toEqual([]);
  });

  test('shows a warning toast for an incorrect sidebarMode and claims replace', () => {
    const { host, claims, toasts } = fakeHost({ options: { sidebarMode: 'hide' } });
    start(host, Pass, fakeGit().git);
    expect(toasts).toEqual([
      {
        variant: 'warning',
        title: 'opencode-status-sidebar',
        message:
          '"sidebarMode" must be "replace" or "append". The Plugin ignores this value in cli.json.',
      },
    ]);
    expect(claims.map(placement)).toEqual(['replace sidebar.content', 'replace sidebar.footer']);
  });

  test('shows no toast and claims no sidebar slot with sidebar: false and a sidebarMode', () => {
    const { host, claims, toasts } = fakeHost({
      options: { sidebar: false, sidebarMode: 'append' },
    });
    start(host, Pass, fakeGit().git);
    expect(toasts).toEqual([]);
    expect(claims.map(placement).filter((p) => p.includes('sidebar.'))).toEqual([]);
  });

  test('claims no sidebar slot with sidebar: false', () => {
    const { host, claims } = fakeHost({ options: { sidebar: false } });
    start(host, Pass, fakeGit().git);
    expect(claims.map(placement).filter((p) => p.includes('sidebar.'))).toEqual([]);
  });

  test('shows a warning toast for an incorrect value and claims the sidebar footer', () => {
    const { host, claims, toasts } = fakeHost({ options: { sidebar: 'no' } });
    start(host, Pass, fakeGit().git);
    expect(toasts).toEqual([
      {
        variant: 'warning',
        title: 'opencode-status-sidebar',
        message: '"sidebar" must be true or false. The Plugin ignores this value in cli.json.',
      },
    ]);
    expect(claims.map(placement)).toEqual(['replace sidebar.content', 'replace sidebar.footer']);
  });

  test('draws the opencode version and the opencode-status-sidebar version in the sidebar footer', async () => {
    const { host, claims } = fakeHost();
    start(host, Pass, fakeGit().git);
    const footer = findClaim(claims, 'sidebar.footer');
    const frame = await drawFrame((): JSX.Element => footer.render({ sessionID: 'ses_1' }), {
      width: 60,
      height: 2,
    });
    const versions = `opencode: 2.5.1 │ status-sidebar: ${pkg.version}`;
    expect(frame.split('\n')[0]).toBe(`${versions.padEnd(59)}${GEAR}`);
  });

  test('draws the sidebar footer in the colors of the opencode theme', async () => {
    const { host, claims } = fakeHost();
    start(host, Pass, fakeGit().git);
    const footer = findClaim(claims, 'sidebar.footer');
    const { rows, fg } = await drawColors(
      (): JSX.Element => footer.render({ sessionID: 'ses_1' }),
      { width: 60, height: 2 },
    );
    const row = rows[0] ?? '';
    const at = (part: string): RGBA | undefined => fg(0, row.indexOf(part));
    expect({
      opencodeLabel: at('opencode:'),
      opencodeVersion: at('2.5.1'),
      separator: at('│'),
      statusSidebarLabel: at('status-sidebar:'),
      statusSidebarVersion: at(pkg.version),
    }).toEqual({
      opencodeLabel: theme.text.muted,
      opencodeVersion: theme.text.base,
      separator: theme.text.faint,
      statusSidebarLabel: theme.text.muted,
      statusSidebarVersion: theme.text.base,
    });
  });

  test('draws the Header and the Built-in Sidebar plugins in sidebar.content', async () => {
    const { host, claims } = fakeHost();
    start(host, Pass, fakeGit().git);
    const content = findClaim(claims, 'sidebar.content');
    const frame = await drawFrame((): JSX.Element => content.render({ sessionID: 'ses_1' }), {
      width: 42,
      height: 40,
    });
    const rows = frame.trimEnd().split('\n');
    expect(rows.map((row) => row.trimEnd())).toEqual([
      '/srv/app',
      '',
      '═'.repeat(42),
      '',
      `▼ Context:${'0'.padStart(32)}`,
      '',
      '  no limit known',
      '',
      '─'.repeat(42),
      '▼ Speed:',
      '',
      '  –                   –                  –',
      '  TTFT               PP                 TG',
      '',
      '─'.repeat(42),
      '▼ Todo:',
      '',
      '  no tasks yet',
      '',
      '─'.repeat(42),
      `▼ Skills:${'0'.padStart(33)}`,
      '',
      '  no skills used yet',
      '',
      '─'.repeat(42),
      '▼ MCP:',
      '',
      '  no calls yet',
      '',
      '─'.repeat(42),
      '▼ Agents & shells:',
      '',
      '  nothing running',
    ]);
  });

  test('releases each claim on cleanup', () => {
    const { host, claims, released } = fakeHost();
    const cleanup = start(host, Pass, fakeGit().git);
    cleanup();
    expect(released).toEqual(claims);
  });
});
