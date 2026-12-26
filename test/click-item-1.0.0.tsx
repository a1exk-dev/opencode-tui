import type { RGBA } from '@opentui/core';
import type { JSX } from '@opentui/solid';
import { createSignal } from 'solid-js';
import { useTheme } from '../src/parts/context.ts';

// The `ClickItem` of version 1.0.0, without its click. Published External Sidebar plugins have a copy of it. It reads only the theme,
// so do not change it together with `src/parts/click-item.tsx`.
export function ClickItem(props: {
  readonly onClick: () => void;
  readonly children: (nameColor: (base?: RGBA) => RGBA) => JSX.Element;
}): JSX.Element {
  const theme = useTheme();
  const [hover, setHover] = createSignal(false);
  return (
    <box width="100%" onMouseOver={() => setHover(true)} onMouseOut={() => setHover(false)}>
      {props.children((base = theme.text.base) => (hover() ? theme.hue.accent[500] : base))}
    </box>
  );
}
