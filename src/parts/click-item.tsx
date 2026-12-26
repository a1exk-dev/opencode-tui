import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { useParts } from './context.ts';
import { useHoverClick } from './hover-click.ts';

// An item that opens something with a left click. The action runs when the button goes up, because opencode closes a dialog when
// the button goes up outside its box. While the pointer is on the item, the item has the row background of the Sidebar. `children`
// gets a function for the color of the name. It gives the main text color while the pointer is on the item, and else the color `base`.
// The default of `base` is the main text color. An older Sidebar gives no row background, so the name then has the accent color below
// the pointer.
export function ClickItem(props: {
  readonly onClick: () => void;
  readonly children: (nameColor: (base?: RGBA) => RGBA) => JSX.Element;
}): JSX.Element {
  const parts = useParts();
  const { hover, handlers } = useHoverClick(() => {
    props.onClick();
  });
  const hoverColor = (): RGBA =>
    parts.rowBackground === undefined ? parts.theme.hue.accent[500] : parts.theme.text.base;
  return (
    <box width="100%" backgroundColor={hover() ? parts.rowBackground : undefined} {...handlers}>
      {props.children((base = parts.theme.text.base) => (hover() ? hoverColor() : base))}
    </box>
  );
}
