import { onTestFinished } from 'vitest';
import { fakeGit } from './fake-git.ts';
import { fakeHost } from './fake-host.ts';
import { BUILTIN_IDS } from './open-settings.ts';
import type { Screen } from './open-sidebar.tsx';
import { openSidebar } from './open-sidebar.tsx';

type HostInput = NonNullable<Parameters<typeof fakeHost>[0]>;

export type Opened = Screen & {
  readonly fake: ReturnType<typeof fakeHost>;
  // The rows of the Sidebar below the Header, with no blank row and no rule.
  readonly rows: () => Promise<ReadonlyArray<string>>;
  // Clicks on the row with the text.
  readonly clickOn: (text: string) => Promise<void>;
};

// Starts the Plugin and draws the Sidebar. Only `Todo` of the Built-in Sidebar plugins is on.
export async function openExternal(input: HostInput = {}): Promise<Opened> {
  const off = BUILTIN_IDS.filter((id) => id !== 'todo');
  const fake = fakeHost({
    ...input,
    settings: {
      ...Object.fromEntries(off.map((id) => [`plugins.${id}.enabled`, false])),
      ...input.settings,
    },
  });
  const screen = await openSidebar(fake, fakeGit().git);
  onTestFinished(() => {
    screen.release();
    screen.destroy();
  });
  return {
    ...screen,
    fake,
    clickOn: async (text) => {
      const row = (await screen.frame()).findIndex((line) => line.includes(text));
      await screen.click(3, row);
    },
    rows: async () =>
      (await screen.frame()).slice(4).filter((row) => row !== '' && !row.startsWith('─')),
  };
}

// The warning toast of this Plugin.
export const warning = (message: string): object => ({
  variant: 'warning',
  title: 'opencode-status-sidebar',
  message,
});

// The rows of `Todo`.
export const TODO = ['▼ Todo:', '  no tasks yet'];
