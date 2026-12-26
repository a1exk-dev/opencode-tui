import { RGBA } from '@opentui/core';
import { contrast, shownColor } from './contrast.ts';

// A color in Oklab, the rectangular form of OKLCH. `a` and `b` hold the hue and the chroma.
type Oklab = { readonly lightness: number; readonly a: number; readonly b: number };

const WHITE = RGBA.fromInts(255, 255, 255);
const BLACK = RGBA.fromInts(0, 0, 0);

// Each step halves the interval, so this number of steps is more exact than the 256 values of a color channel.
const STEPS = 16;

const toLinear = (value: number): number =>
  value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;

const fromLinear = (value: number): number =>
  value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;

function toOklab({ r, g, b }: RGBA): Oklab {
  const [red, green, blue] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  return {
    lightness: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

// Gives the value of a linear channel from 0 to 255.
const toByte = (channel: number): number =>
  Math.round(255 * fromLinear(Math.min(1, Math.max(0, channel))));

// Gives the linear channels. A channel below 0 or above 1 tells that a screen cannot show the color.
function toChannels({ lightness, a, b }: Oklab): readonly [number, number, number] {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

// Finds the limit between the numbers that pass and the numbers that fail, and gives the last number that passes.
function closestPass(pass: number, fail: number, passes: (value: number) => boolean): number {
  let [good, bad] = [pass, fail];
  for (let step = 0; step < STEPS; step += 1) {
    const middle = (good + bad) / 2;
    if (passes(middle)) {
      good = middle;
    } else {
      bad = middle;
    }
  }
  return good;
}

// Gives the color as the screen shows it. A color that a screen cannot show gets less chroma, and its hue stays.
function toRgba(color: Oklab): RGBA {
  const withChroma = (part: number): Oklab => ({
    lightness: color.lightness,
    a: color.a * part,
    b: color.b * part,
  });
  const isVisible = (part: number): boolean =>
    toChannels(withChroma(part)).every((channel) => channel >= 0 && channel <= 1);
  const [red, green, blue] = toChannels(
    withChroma(isVisible(1) ? 1 : closestPass(0, 1, isVisible)),
  );
  return RGBA.fromInts(toByte(red), toByte(green), toByte(blue));
}

// Changes only the lightness of a color with less than `target` contrast on the background, until it has this contrast. The
// lightness goes to white or to black, whichever has the higher contrast. The background must be opaque, and the result is opaque.
export function withContrast(color: RGBA, background: RGBA, target: number): RGBA {
  const start = toOklab(shownColor(color, background));
  const end = contrast(WHITE, background) >= contrast(BLACK, background) ? 1 : 0;
  const at = (lightness: number): RGBA => toRgba({ ...start, lightness });
  return at(
    closestPass(end, start.lightness, (lightness) => contrast(at(lightness), background) >= target),
  );
}
