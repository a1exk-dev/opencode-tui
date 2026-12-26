import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createMemo, For, Show } from 'solid-js';
import { useHoverClick } from '../parts/hover-click.ts';
import type { ReadableTheme } from '../readable-colors/readable-theme.ts';
import { createWidth } from '../width.ts';

export type Versions = {
  readonly opencode: string;
  readonly statusSidebar: string;
};

// The labels use `muted`, the versions use `base`, and the separator uses `faint`.
type FooterTone = 'base' | 'muted' | 'faint';

// The colors that the versions footer reads.
type FooterTheme = Pick<ReadableTheme, 'rowBackground'> & {
  readonly text: Readonly<Record<FooterTone, RGBA>>;
};

type FooterSegment = { readonly text: string; readonly tone: FooterTone };

type FooterLine = ReadonlyArray<FooterSegment>;

// The sign needs a Nerd Font.
const GEAR = '\u{F013}';

// The minimum space between the versions and the gear.
const GEAR_GAP = 1;

const SEPARATOR: FooterSegment = { text: ' │ ', tone: 'faint' };

const lineWidth = (line: FooterLine): number =>
  line.reduce((sum, segment) => sum + segment.text.length, 0);

// 1 row when the row and the gear fit the width, else 1 row for each version.
function versionLines(versions: Versions, width: number): Array<FooterLine> {
  const opencode: FooterLine = [
    { text: 'opencode: ', tone: 'muted' },
    { text: versions.opencode, tone: 'base' },
  ];
  const statusSidebar: FooterLine = [
    { text: 'status-sidebar: ', tone: 'muted' },
    { text: versions.statusSidebar, tone: 'base' },
  ];
  const row: FooterLine = [...opencode, SEPARATOR, ...statusSidebar];
  return lineWidth(row) + GEAR_GAP + GEAR.length <= width ? [row] : [opencode, statusSidebar];
}

// A click on the gear opens the settings view.
function Gear(props: { readonly theme: FooterTheme; readonly onClick: () => void }): JSX.Element {
  const { hover, handlers } = useHoverClick(() => {
    props.onClick();
  });
  return (
    <box
      flexShrink={0}
      marginLeft={GEAR_GAP}
      backgroundColor={hover() ? props.theme.rowBackground : undefined}
      {...handlers}
    >
      <text
        wrapMode="none"
        selectable={false}
        fg={hover() ? props.theme.text.base : props.theme.text.muted}
      >
        {GEAR}
      </text>
    </box>
  );
}

// The footer reads each color from `theme` when it draws, so a change of the opencode theme changes the colors.
export function VersionsFooter(props: {
  readonly versions: Versions;
  readonly theme: FooterTheme;
  readonly onOpenSettings: () => void;
}): JSX.Element {
  const measured = createWidth(Number.POSITIVE_INFINITY);
  const lines = createMemo(() => versionLines(props.versions, measured.width()));
  return (
    <box width="100%" onSizeChange={measured.onSizeChange}>
      <For each={lines()}>
        {(line, index): JSX.Element => (
          <box flexDirection="row" width="100%">
            <box flexDirection="row" flexGrow={1} flexShrink={1} minWidth={0} overflow="hidden">
              <For each={line}>
                {(segment): JSX.Element => (
                  <text flexShrink={0} wrapMode="none" fg={props.theme.text[segment.tone]}>
                    {segment.text}
                  </text>
                )}
              </For>
            </box>
            <Show when={index() === lines().length - 1}>
              <Gear
                theme={props.theme}
                onClick={() => {
                  props.onOpenSettings();
                }}
              />
            </Show>
          </box>
        )}
      </For>
    </box>
  );
}
