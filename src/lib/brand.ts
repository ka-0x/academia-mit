import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/*
 * The Khaos Group K mark. The path is traced from page 1 of KHAOS_GROUP.pdf by
 * scripts/trace-khaos-logo.py and stored in public/brand/khaos-k-mark.svg.
 * The same path feeds the logo, the hero animation and the generated icons.
 */
const source = fs.readFileSync(fileURLToPath(new URL('../../public/brand/khaos-k-mark.svg', import.meta.url)), 'utf8');
const match = /<path[^>]*\sd="([^"]+)"/.exec(source);

if (!match) {
  throw new Error('[brand] public/brand/khaos-k-mark.svg has no path. Run: python3 scripts/trace-khaos-logo.py <KHAOS_GROUP.pdf>');
}

const d = match[1];

export const khaosMark = {
  viewBox: '0 0 512 512',
  /** Full outline: one outer contour and two inner counters. */
  d,
  /** The same outline split per contour, for the line-draw animation. */
  contours: d.match(/M[^M]+/g) ?? [d],
};
