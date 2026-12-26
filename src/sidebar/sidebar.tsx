import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { children, createMemo, createSignal, ErrorBoundary, For, Show, untrack } from 'solid-js';
import { columnsOf } from '../columns.ts';
import type { Internal } from '../external/contract.ts';
import type { GitState } from '../header/git-state.ts';
import { Header } from '../header/header.tsx';
import { createMovingClock } from '../parts/clock.ts';
import type { Parts } from '../parts/context.ts';
import { PartsProvider } from '../parts/context.ts';
import { onLeftClick } from '../parts/left-click.ts';
import { Rule } from '../parts/rule.tsx';
import { TitleRoomProvider } from '../parts/title-room.ts';
import type { SidebarPluginContent } from '../plugins/plugin.ts';
import type { ReadableTheme } from '../readable-colors/readable-theme.ts';
import type { SidebarTheme } from '../theme.ts';
import { createWidth } from '../width.ts';

const EXPANDED = '▼';
// U+FE0E asks for the text form, so no font draws the marker as an emoji.
const FOLDED = '▶\uFE0E';
// The columns between the title and the right side of a title row.
const TITLE_GAP = 1;

// Each Sidebar plugin draws inside its own provider. The entry gives the Plugin Context to the Sidebar plugin through
// the provider.
export type SidebarPluginProvider = (props: { readonly children: JSX.Element }) => JSX.Element;

// A Sidebar plugin whose `create` has its input.
export type ReadyPlugin = {
  readonly id: string;
  readonly title: string;
  readonly create: (internal: Internal) => SidebarPluginContent;
};

export type SidebarProps = {
  // The path of the session folder for the Header. It is undefined when opencode does not have the session.
  readonly path: string | undefined;
  // The git state for the Header. It is undefined when there is no repo and when there is no git result.
  readonly git: GitState | undefined;
  // The Sidebar plugins from the top to the bottom. The same object is the same Sidebar plugin. A new object with the same `id`
  // replaces the content.
  readonly plugins: ReadonlyArray<ReadyPlugin>;
  // Tells if the Sidebar plugin with the id is folded.
  readonly folded: (id: string) => boolean;
  readonly onToggle: (id: string, folded: boolean) => void;
  readonly theme: ReadableTheme;
  // Tells if the animations of opencode are on.
  readonly animations: () => boolean;
  readonly provider: SidebarPluginProvider;
};

export function Sidebar(props: SidebarProps): JSX.Element {
  const parts: Parts = {
    clock: createMovingClock(() => props.animations()),
    get theme(): SidebarTheme {
      return props.theme;
    },
    get rowBackground(): RGBA {
      return props.theme.rowBackground;
    },
  };
  return (
    <box width="100%">
      <Header path={props.path} git={props.git} theme={props.theme} />
      <PartsProvider value={parts}>
        {/* The objects are the keys of the rows, so a Sidebar plugin keeps its open lists when the sequence changes. */}
        <For each={props.plugins}>
          {(plugin, index): JSX.Element => {
            // The sessions of opencode change many times. An equal fold state draws nothing again.
            const folded = createMemo(() => props.folded(plugin.id));
            return (
              <>
                <Show when={index() > 0}>
                  <Rule glyph="─" color={props.theme.border.base} />
                </Show>
                <PluginRow
                  plugin={plugin}
                  parts={parts}
                  folded={folded()}
                  theme={props.theme}
                  provider={props.provider}
                  onToggle={() => {
                    props.onToggle(plugin.id, !folded());
                  }}
                />
              </>
            );
          }}
        </For>
      </PartsProvider>
    </box>
  );
}

// The fold state, the click on the title row, and the colors of one Sidebar plugin.
type FoldProps = {
  readonly folded: boolean;
  readonly onToggle: () => void;
  readonly theme: ReadableTheme;
};

type PluginRowProps = FoldProps & {
  readonly plugin: ReadyPlugin;
  readonly parts: Parts;
};

// The terminal columns next to the title in a title row.
type MeasuredRoom = {
  readonly room: () => number;
  // Give it to `onSizeChange` of the title row.
  readonly onSizeChange: ReturnType<typeof createWidth>['onSizeChange'];
};

const markerOf = (folded: boolean): string => (folded ? FOLDED : EXPANDED);
const titleOf = (title: string): string => ` ${title}:`;

function useMeasuredRoom(props: Pick<PluginRowProps, 'folded' | 'plugin'>): MeasuredRoom {
  const renderer = useRenderer();
  // Before the first layout, the right side has no limit.
  const { width, onSizeChange } = createWidth(Number.POSITIVE_INFINITY);
  const room = createMemo(() => {
    const text = markerOf(props.folded) + titleOf(props.plugin.title);
    return width() - columnsOf(text, renderer.widthMethod) - TITLE_GAP;
  });
  return { room, onSizeChange };
}

// One Sidebar plugin inside its own provider and its own error boundary. The boundary holds the title row too, because the
// title row calls `count` and `summary`.
function PluginRow(
  props: PluginRowProps & { readonly provider: SidebarPluginProvider },
): JSX.Element {
  // `create` runs before the title row exists, so the row does not own its room.
  const titleRoom = useMeasuredRoom(props);
  const fallback = (error: unknown): JSX.Element => (
    <PluginBlock {...props} title={props.plugin.title} titleRoom={titleRoom} result={{ error }} />
  );
  return (
    <ErrorBoundary fallback={fallback}>
      <props.provider>
        <CreatedPlugin {...props} titleRoom={titleRoom} />
      </props.provider>
    </ErrorBoundary>
  );
}

// Creates the content 1 time. A fold and a change of the sequence do not create it again.
function CreatedPlugin(props: PluginRowProps & { readonly titleRoom: MeasuredRoom }): JSX.Element {
  const content = untrack(() =>
    props.plugin.create({ parts: props.parts, titleRoom: props.titleRoom.room }),
  );
  return <PluginBlock {...props} title={props.plugin.title} result={{ content }} />;
}

// The content of a Sidebar plugin, or its error after it throws. The Sidebar then calls no function of the Sidebar plugin.
type PluginResult = { readonly content: SidebarPluginContent } | { readonly error: unknown };

type PluginBlockProps = FoldProps & {
  readonly title: string;
  readonly titleRoom: MeasuredRoom;
  readonly result: PluginResult;
};

// The title row and the body of one Sidebar plugin.
function PluginBlock(props: PluginBlockProps): JSX.Element {
  return (
    <>
      <TitleRow {...props} />
      <Show when={!props.folded}>
        <text fg={props.theme.text.base}> </text>
        <box paddingLeft={2}>
          {'content' in props.result ? (
            props.result.content.render()
          ) : (
            <PluginError error={props.result.error} color={props.theme.text.muted} />
          )}
        </box>
        <text fg={props.theme.text.base}> </text>
      </Show>
    </>
  );
}

// The error of a Sidebar plugin that throws, in the place of its body.
function PluginError(props: { readonly error: unknown; readonly color: RGBA }): JSX.Element {
  const message = (): string =>
    props.error instanceof Error ? props.error.message : String(props.error);
  return <text fg={props.color}>Error: {message()}</text>;
}

function TitleRow(props: PluginBlockProps): JSX.Element {
  const [hover, setHover] = createSignal(false);
  // `children` calls the function one time for each change, and also resolves a component that returns a string.
  const right = children((): JSX.Element => {
    if ('error' in props.result) {
      // A folded row hides the body with the error, so the row itself tells that there is an error.
      return props.folded ? 'Error' : '';
    }
    return (
      <TitleRoomProvider value={props.titleRoom.room}>
        {(props.folded ? props.result.content.summary : props.result.content.count)?.()}
      </TitleRoomProvider>
    );
  });
  return (
    <box
      flexDirection="row"
      width="100%"
      backgroundColor={hover() ? props.theme.rowBackground : undefined}
      onSizeChange={props.titleRoom.onSizeChange}
      onMouseDown={onLeftClick(() => {
        props.onToggle();
      })}
      onMouseOver={(): void => {
        setHover(true);
      }}
      onMouseOut={(): void => {
        setHover(false);
      }}
    >
      <text fg={hover() ? props.theme.text.base : props.theme.text.muted}>
        {markerOf(props.folded)}
      </text>
      <text flexShrink={1} wrapMode="none" truncate fg={props.theme.text.base}>
        <b>{titleOf(props.title)}</b>
      </text>
      <box
        flexGrow={1}
        flexShrink={0}
        flexDirection="row"
        justifyContent="flex-end"
        paddingLeft={TITLE_GAP}
      >
        <For each={right.toArray()}>
          {(part): JSX.Element =>
            // OpenTUI does not draw a bare string in a box.
            typeof part === 'string' || typeof part === 'number' ? (
              <text wrapMode="none" fg={props.theme.text.muted}>
                {part}
              </text>
            ) : (
              part
            )
          }
        </For>
      </box>
    </box>
  );
}
