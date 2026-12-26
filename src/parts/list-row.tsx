import { TextAttributes } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useRenderer } from '@opentui/solid';
import { createMemo, Show } from 'solid-js';
import { oneLine } from '../one-line.ts';
import { createWidth } from '../width.ts';
import { useTheme } from './context.ts';
import { cutEnd } from './cut.ts';
import type { Label, LabelText } from './label.ts';
import { labelOf, labelsOf } from './label.ts';
import { Labels } from './labels.tsx';
import type { ItemMark } from './mark.tsx';
import { GAP, Mark } from './mark.tsx';

// The details that show. An empty detail takes no column from the name.
const shownDetails = (details: ReadonlyArray<Label>): ReadonlyArray<Label> =>
  details.flatMap(({ text, color }) => (text === '' ? [] : [{ text: oneLine(text), color }]));

// One item of a Sidebar plugin: the mark, then the name, and 1 or more details at the right edge. A row with no mark starts
// with the name. A name as a string is in the main text color, and each other string is in the muted color.
export function ListRow(props: {
  // A text before the mark, for example `└ ` for an item that belongs to the item above it.
  readonly lead?: LabelText | undefined;
  readonly mark?: ItemMark;
  readonly name: LabelText;
  // Strikes through the name, for example for a cancelled item.
  readonly struck?: boolean;
  readonly detail?: LabelText | ReadonlyArray<LabelText>;
  // The gap between 2 details. The default is the gap after a mark.
  readonly detailGap?: string;
}): JSX.Element {
  const renderer = useRenderer();
  const theme = useTheme();
  // Before the first layout, the row draws the full name, and the box clips it.
  const measured = createWidth(Number.POSITIVE_INFINITY);
  const details = createMemo(() => shownDetails(labelsOf(props.detail ?? [], theme.text.muted)));
  const name = (): Label => labelOf(props.name, theme.text.base);
  const lead = (): Label | undefined =>
    props.lead === undefined ? undefined : labelOf(props.lead, theme.text.muted);
  return (
    <box flexDirection="row" width="100%" height={1}>
      <Show when={lead()}>
        {(shown: () => Label): JSX.Element => (
          <text flexShrink={0} wrapMode="none" fg={shown().color}>
            {shown().text}
          </text>
        )}
      </Show>
      <Show when={props.mark}>{(mark: () => ItemMark): JSX.Element => <Mark mark={mark()} />}</Show>
      <box
        flexGrow={1}
        flexShrink={1}
        flexBasis={0}
        overflow="hidden"
        onSizeChange={measured.onSizeChange}
      >
        <text
          wrapMode="none"
          fg={name().color}
          attributes={props.struck === true ? TextAttributes.STRIKETHROUGH : TextAttributes.NONE}
        >
          {cutEnd(oneLine(name().text), measured.width(), renderer.widthMethod)}
        </text>
      </box>
      <Show when={details().length > 0}>
        <box flexDirection="row" flexShrink={0} marginLeft={1}>
          <Labels labels={details()} gap={props.detailGap ?? GAP} />
        </box>
      </Show>
    </box>
  );
}
