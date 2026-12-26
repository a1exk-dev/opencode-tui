import type { RGBA } from '@opentui/core';
import type { OpencodeTheme } from '../host.ts';
import type { SidebarTheme } from '../theme.ts';
import { contrast } from './contrast.ts';
import { withContrast } from './lightness.ts';

// The minimum APCA lightness contrast of each role. A color with less contrast is hard to read.
const TEXT_MINIMUM = 30;
const FAINT_MINIMUM = 20;
const LINE_MINIMUM = 8;
// A corrected state color gets more contrast than the minimum, so that the user notices the state.
const STATE_TARGET = 40;

// The colors that this Plugin draws with. `SidebarTheme` is public, so the row background is not a member of it.
export type ReadableTheme = SidebarTheme & {
  // The background of the selected row and of the row below the pointer.
  readonly rowBackground: RGBA;
};

// Gives the colors that the parts draw with. It keeps each readable color of the opencode theme and corrects each color with too
// little contrast on the background. It changes neither the main text color nor the row background. The rule uses only the colors of
// `theme`, so it needs no name of a theme. Each read of a color reads `theme` again, so a color changes with the opencode theme.
export function readableTheme(
  theme: () => OpencodeTheme,
  backgroundOf: (theme: OpencodeTheme) => RGBA,
): ReadableTheme {
  const background = (): RGBA => backgroundOf(theme());
  // The real color behind a background that is not opaque is unknown. The Plugin then keeps the colors of the opencode theme.
  const isWeak = (color: RGBA, minimum: number): boolean =>
    background().a === 1 && contrast(color, background()) < minimum;
  const corrected = (color: RGBA, minimum: number): RGBA =>
    isWeak(color, minimum) ? withContrast(color, background(), minimum) : color;
  // A readable `replacement` replaces a weak color. Without one, the color keeps its hue and gets more contrast.
  const correctedState = (color: RGBA, replacement?: RGBA): RGBA => {
    if (!isWeak(color, TEXT_MINIMUM)) {
      return color;
    }
    return replacement !== undefined && !isWeak(replacement, TEXT_MINIMUM)
      ? replacement
      : withContrast(color, background(), STATE_TARGET);
  };
  return {
    text: {
      get base() {
        return theme().text.base;
      },
      get muted() {
        return corrected(theme().text.muted, TEXT_MINIMUM);
      },
      get faint() {
        return corrected(theme().text.faint, FAINT_MINIMUM);
      },
      feedback: {
        success: {
          get base() {
            const { text, diff } = theme();
            return correctedState(text.feedback.success.base, diff.highlight.added);
          },
        },
        warning: {
          get base() {
            return correctedState(theme().text.feedback.warning.base);
          },
        },
        error: {
          get base() {
            const { text, diff } = theme();
            return correctedState(text.feedback.error.base, diff.highlight.removed);
          },
        },
      },
    },
    hue: {
      accent: {
        // `SidebarTheme` is public, so its member keeps the name 500. The full accent of the opencode theme is the step 400.
        get 500() {
          const { hue, text } = theme();
          return isWeak(hue.accent[400], TEXT_MINIMUM) ? text.base : hue.accent[400];
        },
      },
    },
    border: {
      get base() {
        return corrected(theme().border.base, LINE_MINIMUM);
      },
    },
    get rowBackground() {
      return theme().background.raised.max;
    },
  };
}
