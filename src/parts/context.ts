import type { RGBA } from '@opentui/core';
import { createContext, useContext } from 'solid-js';
import type { SidebarTheme } from '../theme.ts';
import type { MovingClock } from './clock.ts';

// What the Sidebar gives to the shared parts. A shared part does not read the Plugin Context.
export type Parts = {
  readonly theme: SidebarTheme;
  readonly clock: MovingClock;
  // The background of the row below the pointer. An older version of this Plugin does not give it to the copy of an author.
  readonly rowBackground?: RGBA | undefined;
};

const PartsContext = createContext<Parts>();

// The Sidebar puts all Sidebar plugins into this provider.
export const PartsProvider = PartsContext.Provider;

export function useParts(): Parts {
  const parts = useContext(PartsContext);
  if (parts === undefined) {
    throw new Error('A shared part must be inside the Sidebar.');
  }
  return parts;
}

// Gives the theme of the Sidebar. Each read of a member gives the current theme, so a color changes with the theme. A member
// that a caller reads outside a Solid computation does not change.
export function useTheme(): SidebarTheme {
  const parts = useParts();
  return {
    get text(): SidebarTheme['text'] {
      return parts.theme.text;
    },
    get hue(): SidebarTheme['hue'] {
      return parts.theme.hue;
    },
    get border(): SidebarTheme['border'] {
      return parts.theme.border;
    },
  };
}
