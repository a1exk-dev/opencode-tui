import { createSignal } from 'solid-js';
import type { ReleaseClick } from './release-click.ts';
import { useReleaseClick } from './release-click.ts';

export type HoverClick = {
  // Tells if the pointer is on the box.
  readonly hover: () => boolean;
  readonly handlers: ReleaseClick & { readonly onMouseOver: () => void };
};

// The handlers of `useReleaseClick` for a box that changes its look while the pointer is on it.
export function useHoverClick(action: () => void): HoverClick {
  const [hover, setHover] = createSignal(false);
  const click = useReleaseClick(action);
  return {
    hover,
    handlers: {
      ...click,
      onMouseOver: () => {
        setHover(true);
      },
      onMouseOut: () => {
        click.onMouseOut();
        setHover(false);
      },
    },
  };
}
