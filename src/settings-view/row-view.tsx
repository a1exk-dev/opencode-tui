import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { Show } from 'solid-js';
import { useReleaseClick } from '../parts/release-click.ts';
import type { ReadableTheme } from '../readable-colors/readable-theme.ts';
import { Cell } from './cell.tsx';
import type { Row, Tone } from './row.ts';

// The mark of a changed setting.
export const CHANGED = '•';

// The Nerd Font signs of a Sidebar plugin that is on or off: an eye, and an eye with a line.
const EYE_ON = '\uF06E';
const EYE_OFF = '\uF070';

// A part of a row with its own click.
function ClickCell(props: {
  readonly text: string;
  readonly color: RGBA;
  readonly onClick: () => void;
}): JSX.Element {
  const click = useReleaseClick(() => {
    props.onClick();
  });
  return (
    <box flexShrink={0} {...click}>
      <Cell text={props.text} color={props.color} />
    </box>
  );
}

// One row of the list. The eye and the label are at the left. The signs of a move, the mark, and the value are at the right.
export function RowView(props: {
  readonly id: string;
  readonly row: Row;
  readonly selected: boolean;
  readonly theme: ReadableTheme;
  readonly onSelect: () => void;
}): JSX.Element {
  const enter = (): void => {
    props.row.enter();
  };
  const label = useReleaseClick(enter);
  const toneColor = (tone: Tone): RGBA =>
    ({
      on: props.theme.text.feedback.success.base,
      off: props.theme.text.faint,
      plain: props.theme.text.base,
      muted: props.theme.text.muted,
    })[tone];
  // The space of the 2 signs stays while the row is not selected, so the value does not move.
  const sign = (text: string): string => (props.selected ? text : ' '.repeat(text.length));
  return (
    <box
      id={props.id}
      flexDirection="row"
      flexShrink={0}
      width="100%"
      height={1}
      backgroundColor={props.selected ? props.theme.rowBackground : undefined}
      // The list can scroll below a pointer that does not move, so `onMouseOver` selects an incorrect row.
      onMouseMove={() => {
        props.onSelect();
      }}
      onMouseDown={() => {
        props.onSelect();
      }}
    >
      <ClickCell
        text="› "
        color={props.selected ? props.theme.text.base : props.theme.text.faint}
        onClick={enter}
      />
      <Show when={props.row.toggle}>
        {(toggle: () => NonNullable<Row['toggle']>): JSX.Element => (
          <ClickCell
            text={`${toggle().isOn() ? EYE_ON : EYE_OFF} `}
            color={toneColor(toggle().isOn() ? 'on' : 'off')}
            onClick={() => {
              toggle().run();
            }}
          />
        )}
      </Show>
      <box flexDirection="row" flexGrow={1} {...label}>
        <Cell text={props.row.label} color={props.theme.text.base} bold={props.selected} />
      </box>
      <Show when={props.selected && props.row.move}>
        {(move: () => NonNullable<Row['move']>): JSX.Element => (
          <box flexDirection="row" flexShrink={0}>
            <ClickCell text="▲ " color={props.theme.text.base} onClick={() => move()(-1)} />
            <ClickCell text="▼ " color={props.theme.text.base} onClick={() => move()(1)} />
            <ClickCell text=" " color={props.theme.text.base} onClick={enter} />
          </box>
        )}
      </Show>
      <Show when={props.row.change?.changed()}>
        <ClickCell
          text={`${CHANGED} `}
          color={props.selected ? props.theme.text.base : props.theme.hue.accent[500]}
          onClick={enter}
        />
      </Show>
      <Show when={props.row.step !== undefined}>
        <ClickCell
          text={sign('‹ ')}
          color={props.theme.text.muted}
          onClick={() => props.row.step?.(-1)}
        />
      </Show>
      <ClickCell
        text={props.row.value().text}
        color={toneColor(props.row.value().tone)}
        onClick={enter}
      />
      <Show when={props.row.step !== undefined}>
        <ClickCell
          text={sign(' ›')}
          color={props.theme.text.muted}
          onClick={() => props.row.step?.(1)}
        />
      </Show>
    </box>
  );
}
