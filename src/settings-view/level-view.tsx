import type { BoxRenderable, ScrollBoxRenderable } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useTerminalDimensions } from '@opentui/solid';
import { createEffect, createSignal, For } from 'solid-js';
import type { Host, KeymapCommand } from '../host.ts';
import { Rule } from '../parts/rule.tsx';
import type { ReadableTheme } from '../readable-colors/readable-theme.ts';
import { Cell } from './cell.tsx';
import { KEYS } from './keys.ts';
import type { LevelState } from './open-levels.ts';
import { CHANGED, RowView } from './row-view.tsx';
import type { Row } from './row.ts';

const MIN_LIST_ROWS = 3;

const HELP_ROWS = 2;

// The rows of the level without the list and the keys: the help, the rule, and the 3 blank rows between the parts.
const FIXED_ROWS = HELP_ROWS + 4;

const command = (bind: string, title: string, run: KeymapCommand['run']): KeymapCommand => ({
  bind,
  title,
  group: 'Status sidebar settings',
  run,
});

const elementID = (row: Row): string => `settings-row-${row.id}`;

// The list, the help, and the keys of one level. The dialog draws the title row above it.
export function LevelView(props: {
  readonly state: LevelState;
  // The rows of the dialog above and below the level.
  readonly outerRows: number;
  // Goes 1 level back. It gives false when the dialog must close.
  readonly onBack: () => boolean;
  readonly keymap: Pick<Host['keymap'], 'layer'>;
  readonly theme: ReadableTheme;
}): JSX.Element {
  const size = useTerminalDimensions();
  const [keyRows, setKeyRows] = createSignal(1);
  const level = (): LevelState['level'] => props.state.level;
  const selected = (): Row | undefined =>
    level()
      .rows()
      .find(({ id }) => id === props.state.selectedID()) ?? level().rows()[0];
  const listRows = (): number =>
    Math.min(
      level().rows().length,
      Math.max(MIN_LIST_ROWS, size().height - props.outerRows - FIXED_ROWS - keyRows()),
    );
  const select = (row: Row | undefined): void => {
    if (row?.id !== selected()?.id) {
      selected()?.cancel?.();
    }
    props.state.select(row?.id);
  };
  const go = (by: 1 | -1): void => {
    const rows = level().rows();
    const index = rows.findIndex(({ id }) => id === selected()?.id);
    select(rows.at((index + by) % rows.length));
  };
  const [list, setList] = createSignal<ScrollBoxRenderable>();
  const showSelected = (): void => {
    const row = selected();
    if (row !== undefined) {
      list()?.scrollChildIntoView(elementID(row));
    }
  };
  createEffect(showSelected);
  // The wheel can move the selected row out of the list. A key must not change a row that the user does not see.
  const selectVisible = (): void => {
    const box = list();
    if (box !== undefined) {
      const rows = level().rows();
      const index = rows.findIndex(({ id }) => id === selected()?.id);
      const last = box.scrollTop + box.height - 1;
      select(rows[Math.min(Math.max(index, box.scrollTop), last)]);
    }
  };
  props.keymap.layer(() => ({
    // Only this mode is active while a dialog is open.
    mode: 'modal',
    commands: [
      command(KEYS.up, 'Previous row', () => {
        go(-1);
      }),
      command(KEYS.down, 'Next row', () => {
        go(1);
      }),
      command(KEYS.enter, 'Open or change', () => selected()?.enter()),
      command(KEYS.space, 'Open or change', () => selected()?.enter()),
      command(KEYS.left, 'Previous value', () => selected()?.step?.(-1)),
      command(KEYS.right, 'Next value', () => selected()?.step?.(1)),
      command(KEYS.toggle, 'Turn on or off', () => selected()?.toggle?.run()),
      command(KEYS.moveUp, 'Move up', () => selected()?.move?.(-1)),
      command(KEYS.moveDown, 'Move down', () => selected()?.move?.(1)),
      command(KEYS.reset, 'Reset', () => selected()?.change?.reset()),
      // After `false`, opencode closes the dialog.
      command(KEYS.back, 'Back', () =>
        selected()?.cancel?.() || props.onBack() ? undefined : false,
      ),
    ],
  }));
  const changeNote = (): string => {
    const value = selected()?.change;
    return value?.changed() ? `${CHANGED} changed, ${value.note()}` : '';
  };
  return (
    <box flexShrink={0} gap={1}>
      <scrollbox
        ref={(box: ScrollBoxRenderable) => {
          setList(box);
        }}
        flexShrink={0}
        height={listRows()}
        scrollbarOptions={{ visible: false, onChange: selectVisible }}
        // A lower screen makes the list lower only in the next layout.
        onSizeChange={showSelected}
      >
        <For each={level().rows()}>
          {(row): JSX.Element => (
            <RowView
              id={elementID(row)}
              row={row}
              selected={row === selected()}
              theme={props.theme}
              onSelect={() => {
                select(row);
              }}
            />
          )}
        </For>
      </scrollbox>
      <box flexShrink={0} height={HELP_ROWS} overflow="hidden">
        <Cell text={selected()?.help() ?? ''} color={props.theme.text.muted} />
        <Cell text={changeNote()} color={props.theme.hue.accent[500]} />
      </box>
      <Rule glyph="─" color={props.theme.text.faint} />
      <box
        flexDirection="row"
        flexShrink={0}
        flexWrap="wrap"
        columnGap={2}
        onSizeChange={function onSizeChange(this: BoxRenderable) {
          setKeyRows(this.height);
        }}
      >
        <For each={level().keys}>
          {({ key, action }): JSX.Element => (
            <box flexDirection="row" flexShrink={0}>
              <Cell text={`${key} `} color={props.theme.text.base} />
              <Cell text={action} color={props.theme.text.muted} />
            </box>
          )}
        </For>
      </box>
    </box>
  );
}
