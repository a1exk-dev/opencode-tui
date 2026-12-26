import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { describe, expect, test } from 'vitest';
import { ClickItem } from '../src/parts/click-item.tsx';
import type { Draw } from './draw-sidebar.tsx';
import { drawSidebar } from './draw-sidebar.tsx';
import { theme } from './render.ts';

// Draws a Sidebar plugin whose body is one item, in row 2.
async function drawItem(): Promise<{ readonly d: Draw; readonly clicks: () => number }> {
  const [clicks, setClicks] = createSignal(0);
  const d = await drawSidebar([
    {
      id: 'mcp',
      title: 'MCP',
      render: (): JSX.Element => (
        <ClickItem onClick={() => setClicks(clicks() + 1)}>
          {(nameColor): JSX.Element => (
            <>
              <text fg={nameColor()}>github</text>
              <text fg={nameColor(theme.text.muted)}>gitlab</text>
            </>
          )}
        </ClickItem>
      ),
    },
  ]);
  await d.frame();
  return { d, clicks };
}

describe('ClickItem', () => {
  test('runs its action when the button goes up, and not when it goes down', async () => {
    const { d, clicks } = await drawItem();
    await d.press(4, 2);
    expect(clicks()).toBe(0);
    await d.release(4, 2);
    expect(clicks()).toBe(1);
    d.destroy();
  });

  test('gives the name the main text color or the given color, and always the main text color below the pointer', async () => {
    const { d } = await drawItem();
    expect([d.fg(2, 2), d.fg(3, 2)]).toEqual([theme.text.base, theme.text.muted]);
    await d.click(4, 2);
    await d.frame();
    const { base } = theme.text;
    expect([d.fg(2, 2), d.fg(3, 2)]).toEqual([base, base]);
    d.destroy();
  });

  test('has the row background on each of its rows only below the pointer', async () => {
    const { d } = await drawItem();
    const backgrounds = async (): Promise<ReadonlyArray<boolean | undefined>> => {
      await d.frame();
      return [1, 2, 3, 4].map((row) => d.bg(row, 29)?.equals(theme.rowBackground));
    };
    expect(await backgrounds()).toEqual([false, false, false, false]);
    await d.click(4, 2);
    expect(await backgrounds()).toEqual([false, true, true, false]);
    await d.click(4, 4);
    expect(await backgrounds()).toEqual([false, false, false, false]);
    d.destroy();
  });
});
