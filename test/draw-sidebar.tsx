import type { RGBA } from '@opentui/core';
import type { MouseButton } from '@opentui/core/testing';
import { ManualClock } from '@opentui/core/testing';
import type { JSX } from '@opentui/solid';
import { testRender } from '@opentui/solid';
import type { SidebarPluginContent } from '../src/plugins/plugin.ts';
import type { ReadableTheme } from '../src/readable-colors/readable-theme.ts';
import type { Folded } from '../src/sidebar/fold-state.ts';
import type { ReadyPlugin } from '../src/sidebar/sidebar.tsx';
import { Sidebar } from '../src/sidebar/sidebar.tsx';
import { cellBackground, cellColor, theme as hostTheme } from './render.ts';

export function Pass(props: { readonly children: JSX.Element }): JSX.Element {
  return props.children;
}

// A Sidebar plugin that needs no session.
export type StubPlugin = Pick<ReadyPlugin, 'id' | 'title'> & SidebarPluginContent;

export const fromStub = ({ id, title, ...content }: StubPlugin): ReadyPlugin => ({
  id,
  title,
  create: () => content,
});

// A body with one row of text.
export function body(text: string): () => JSX.Element {
  return function Body(): JSX.Element {
    return <text>{text}</text>;
  };
}

// The Header of `drawSidebar`: the path, a blank row, the rule, and a blank row.
const HEADER_ROWS = 4;

// The time of one step of `advance`. It is shorter than one frame of a moving mark.
const STEP_MS = 10;

// Lets a frame that is ready draw.
async function hostTurn(): Promise<void> {
  await new Promise((resolve) => {
    setImmediate(resolve);
  });
}

type TestRenderer = Awaited<ReturnType<typeof testRender>>['renderer'];

// Gives a function that moves the time of the renderer and gives the number of frames that the renderer draws in that
// time. `clock` is the clock of the renderer.
export function createAdvance(
  renderer: Pick<TestRenderer, 'setFrameCallback'>,
  clock: ManualClock,
): (ms: number) => Promise<number> {
  let drawn = 0;
  renderer.setFrameCallback(() => {
    drawn += 1;
    return Promise.resolve();
  });
  return async (ms) => {
    // A frame that a change requested before this time is not a frame of this time.
    await hostTurn();
    const before = drawn;
    for (let step = 0; step < ms; step += STEP_MS) {
      clock.advance(STEP_MS);
      await hostTurn();
    }
    return drawn - before;
  };
}

export type Draw = {
  // Draws the Sidebar and gives its rows below the Header. Row 0 of each function is the first of them.
  readonly frame: () => Promise<Array<string>>;
  // The fg of a cell in the last frame, or undefined when no span covers the cell.
  readonly fg: (row: number, column: number) => RGBA | undefined;
  // The background of a cell in the last frame, or undefined when no span covers the cell.
  readonly bg: (row: number, column: number) => RGBA | undefined;
  // A left click, or a click with a different button.
  readonly click: (x: number, y: number, button?: MouseButton) => Promise<void>;
  // The left button goes down, and it stays down until `release`.
  readonly press: (x: number, y: number) => Promise<void>;
  readonly release: (x: number, y: number) => Promise<void>;
  // Moves the time of the renderer and gives the number of frames that the renderer draws in that time.
  readonly advance: (ms: number) => Promise<number>;
  readonly destroy: () => void;
};

type DrawOptions = {
  readonly folded?: () => Folded;
  readonly onToggle?: (id: string, next: boolean) => void;
  // Tells if the animations of opencode are on.
  readonly animations?: () => boolean;
  readonly width?: number;
  readonly theme?: () => ReadableTheme;
};

// Draws the Sidebar with stub Sidebar plugins, which can be a list that changes, and with a path that fits 1 row.
export async function drawSidebar(
  plugins: ReadonlyArray<StubPlugin> | (() => ReadonlyArray<StubPlugin>),
  {
    folded = () => ({}),
    onToggle = () => undefined,
    animations = () => true,
    width = 30,
    theme = () => hostTheme,
  }: DrawOptions = {},
): Promise<Draw> {
  // The same stub is the same Sidebar plugin after each change of the list.
  const ready = new Map<StubPlugin, ReadyPlugin>();
  const readyOf = (stub: StubPlugin): ReadyPlugin => {
    const plugin = ready.get(stub) ?? fromStub(stub);
    ready.set(stub, plugin);
    return plugin;
  };
  const drawn = (): ReadonlyArray<ReadyPlugin> =>
    (typeof plugins === 'function' ? plugins() : plugins).map(readyOf);
  const clock = new ManualClock();
  const t = await testRender(
    (): JSX.Element => (
      <Sidebar
        path="~"
        git={undefined}
        plugins={drawn()}
        folded={(id) => folded()[id] ?? false}
        onToggle={onToggle}
        theme={theme()}
        animations={animations}
        provider={Pass}
      />
    ),
    { width, height: 12 + HEADER_ROWS, clock },
  );
  const frame = async (): Promise<Array<string>> => {
    // The first pass lays out the rows and gives each rule its width. The next pass draws the rules.
    await t.renderOnce();
    await t.renderOnce();
    return t
      .captureCharFrame()
      .split('\n')
      .slice(HEADER_ROWS)
      .join('\n')
      .trimEnd()
      .split('\n')
      .map((row) => row.trimEnd());
  };
  const click = async (x: number, y: number, button?: MouseButton): Promise<void> => {
    await t.mockMouse.click(x, y + HEADER_ROWS, button);
  };
  return {
    frame,
    fg: (row, column) => cellColor(t.captureSpans().lines, row + HEADER_ROWS, column),
    bg: (row, column) => cellBackground(t.captureSpans().lines, row + HEADER_ROWS, column),
    click,
    press: async (x, y) => {
      await t.mockMouse.pressDown(x, y + HEADER_ROWS);
    },
    release: async (x, y) => {
      await t.mockMouse.release(x, y + HEADER_ROWS);
    },
    advance: createAdvance(t.renderer, clock),
    destroy: () => t.renderer.destroy(),
  };
}
