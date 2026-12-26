import { vi } from 'vitest';
import type {
  ClickItem,
  ListRow,
  Mark,
  registerSidebarPlugin,
  Tally,
  useTheme,
} from '../src/sdk.ts';

export type Copy = {
  readonly registerSidebarPlugin: typeof registerSidebarPlugin;
  readonly useTheme: typeof useTheme;
  readonly ClickItem: typeof ClickItem;
  readonly ListRow: typeof ListRow;
  readonly Mark: typeof Mark;
  readonly Tally: typeof Tally;
};

// The modules that the test and the Sidebar use. `vi.resetModules` makes a later import load new ones.
const solid = await import('solid-js');
const openTuiSolid = await import('@opentui/solid');
const pluginTui = await import('@opencode/plugin/tui');

// Runs `load` with new modules, as the build of an author makes a second copy of the code. The copy has its own Solid contexts, but
// opencode gives the same Solid, the same OpenTUI, and the same `usePlugin` to each Plugin.
async function withNewModules(load: () => Promise<Copy>): Promise<Copy> {
  vi.resetModules();
  vi.doMock('solid-js', () => solid);
  vi.doMock('@opentui/solid', () => openTuiSolid);
  vi.doMock('@opencode/plugin/tui', () => pluginTui);
  const copy = await load();
  vi.doUnmock('solid-js');
  vi.doUnmock('@opentui/solid');
  vi.doUnmock('@opencode/plugin/tui');
  return copy;
}

// Loads a second copy of the code for an author.
export const loadCopy = (): Promise<Copy> => withNewModules(() => import('../src/sdk.ts'));

// Loads a copy that has the `ClickItem` of version 1.0.0.
export const loadOldCopy = (): Promise<Copy> =>
  withNewModules(async () => ({
    ...(await import('../src/sdk.ts')),
    ...(await import('./click-item-1.0.0.tsx')),
  }));
