import { RGBA } from '@opentui/core';

// The luminance of a color as APCA-W3 0.0.98G-4g calculates it for a screen. A very dark color gets a small increase, because the
// light of the screen makes it lighter.
function luminance({ r, g, b }: RGBA): number {
  const sum = 0.2126729 * r ** 2.4 + 0.7151522 * g ** 2.4 + 0.072175 * b ** 2.4;
  // APCA gives the number 1.414, not the square root of 2.
  // oxlint-disable-next-line oxc/approx-constant
  return sum < 0.022 ? sum + (0.022 - sum) ** 1.414 : sum;
}

// Gives the opaque color that the terminal shows for a color on an opaque background. OpenTUI mixes the 2 colors in the same way.
export function shownColor({ r, g, b, a }: RGBA, background: RGBA): RGBA {
  const mix = (over: number, under: number): number => over * a + under * (1 - a);
  return RGBA.fromValues(mix(r, background.r), mix(g, background.g), mix(b, background.b));
}

// The absolute APCA lightness contrast of a text color on a background, from 0 to approximately 108. The background must be opaque.
// APCA gives 0 for each contrast below approximately 7.
export function contrast(color: RGBA, background: RGBA): number {
  const text = luminance(shownColor(color, background));
  const behind = luminance(background);
  const difference = behind > text ? behind ** 0.56 - text ** 0.57 : text ** 0.62 - behind ** 0.65;
  const scaled = difference * 1.14;
  return scaled < 0.1 ? 0 : (scaled - 0.027) * 100;
}
