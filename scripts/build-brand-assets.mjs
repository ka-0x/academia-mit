// Builds the brand assets from the traced Khaos Group K mark.
// The mark is traced from page 1 of KHAOS_GROUP.pdf by scripts/trace-khaos-logo.py
// and stored in public/brand/khaos-k-mark.svg. Do not redraw or restyle it here:
// this script only applies the approved colour and background variants.
//
// Outputs:
//   public/brand/khaos-k.svg          gold mark, transparent (primary)
//   public/brand/khaos-k-navy.svg     navy mark, transparent (light backgrounds)
//   public/brand/khaos-k-mono.svg     single-colour black mark, transparent
//   public/brand/khaos-k-rounded.svg  gold mark on the dark rounded tile
//   public/brand/logo.svg             horizontal lockup on dark
//   public/brand/logo-light.svg       horizontal lockup on light
//   public/brand/hero-k.svg           animated line-draw version (traced outline)
//   public/favicon.svg, icon-192.png, icon-512.png, apple-touch-icon.png
//   public/og/default.svg, public/og/default.png

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BRAND = path.join(ROOT, 'public', 'brand');
const PUBLIC = path.join(ROOT, 'public');

const GOLD = '#F2C230';
const DARK = '#0D0D0D';
const LIGHT = '#F5F2EA';
const NAVY = '#0F2A4A';
const BRONZE = '#7B5814';
const INK = '#F4F1EA';
const MUTED = '#B9B5AA';

const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEWBOX = 512;
// The traced mark fills 92% of its 512 viewBox (4% padding on each side).
const MARK_PADDING = 20.48;

const markSource = await fs.readFile(path.join(BRAND, 'khaos-k-mark.svg'), 'utf8');
const markPath = /<path[^>]*\sd="([^"]+)"/.exec(markSource)?.[1];
if (!markPath) {
  throw new Error('public/brand/khaos-k-mark.svg has no path. Run scripts/trace-khaos-logo.py first.');
}
const contours = markPath.match(/M[^M]+/g) ?? [markPath];

/** Mark placed at (x, y) with a total pixel size. */
function placedMark(x, y, size, fill, extra = '') {
  const scale = size / VIEWBOX;
  return `<g transform="translate(${x} ${y}) scale(${scale})"><path fill="${fill}" fill-rule="evenodd" d="${markPath}"${extra}/></g>`;
}

/** Mark centred on a square tile, with equal padding on all sides. */
function centredMark(tile, contentRatio, fill) {
  const size = (tile * contentRatio) / (1 - (2 * MARK_PADDING) / VIEWBOX);
  const offset = (tile - size) / 2;
  return placedMark(offset, offset, size, fill);
}

function plainMark(fill, label = 'Khaos Group') {
  return `<svg xmlns="${SVG_NS}" viewBox="0 0 ${VIEWBOX} ${VIEWBOX}" role="img" aria-label="${label}">
  <path fill="${fill}" fill-rule="evenodd" d="${markPath}"/>
</svg>
`;
}

function roundedTile({ role = true } = {}) {
  return `<svg xmlns="${SVG_NS}" viewBox="0 0 512 512"${role ? ' role="img" aria-label="Khaos Group"' : ''}>
  <rect x="0" y="0" width="512" height="512" rx="104" fill="${DARK}"/>
  <rect x="4" y="4" width="504" height="504" rx="100" fill="none" stroke="rgba(242,194,48,0.45)" stroke-width="5"/>
  ${centredMark(512, 0.72, GOLD)}
</svg>
`;
}

function horizontalLockup({ background, markFill, nameFill, subFill, dividerFill }) {
  return `<svg xmlns="${SVG_NS}" viewBox="0 0 860 220" role="img" aria-label="Francis Nyoro — Career Journey, with the Khaos Group mark">
  ${background ? `<rect width="860" height="220" fill="${background}"/>` : ''}
  ${placedMark(30, 60, 94, markFill)}
  <line x1="146" y1="52" x2="146" y2="168" stroke="${dividerFill}" stroke-width="3"/>
  <text x="178" y="106" fill="${nameFill}" font-family="DejaVu Sans, Arial, sans-serif" font-size="50" font-weight="700" letter-spacing="-2">FRANCIS NYORO</text>
  <text x="180" y="148" fill="${subFill}" font-family="DejaVu Sans Mono, monospace" font-size="17" letter-spacing="5">CAREER JOURNEY</text>
</svg>
`;
}

function heroSvg() {
  const outlines = contours
    .map((d, index) => `    <path class="k-outline k-outline-${index + 1}" pathLength="1" d="${d}"/>`)
    .join('\n');
  return `<svg xmlns="${SVG_NS}" viewBox="0 0 ${VIEWBOX} ${VIEWBOX}" role="img" aria-label="Khaos Group">
  <style>
    .k-outline { fill: none; stroke: ${GOLD}; stroke-width: 3; stroke-linejoin: miter; stroke-dasharray: 1; stroke-dashoffset: 1; animation: k-draw 1.05s cubic-bezier(.22,1,.36,1) forwards; }
    .k-outline-1 { animation-delay: .1s } .k-outline-2 { animation-delay: .7s } .k-outline-3 { animation-delay: .95s }
    .k-outlines { animation: k-outlines-out .3s ease 1.75s forwards; }
    .k-fill { fill: ${GOLD}; fill-rule: evenodd; opacity: 0; animation: k-fade .5s ease 1.7s forwards; }
    @keyframes k-draw { to { stroke-dashoffset: 0 } }
    @keyframes k-fade { to { opacity: 1 } }
    @keyframes k-outlines-out { to { opacity: 0 } }
    @media (prefers-reduced-motion: reduce) {
      .k-outline, .k-outlines { display: none; animation: none; }
      .k-fill { opacity: 1; animation: none; }
    }
  </style>
  <path class="k-fill" d="${markPath}"/>
  <g class="k-outlines">
${outlines}
  </g>
</svg>
`;
}

function ogSvg() {
  const lines = [];
  for (let x = 0; x <= 1200; x += 56) lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="630" />`);
  for (let y = 0; y <= 630; y += 56) lines.push(`<line x1="0" y1="${y}" x2="1200" y2="${y}" />`);
  return `<svg xmlns="${SVG_NS}" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="glow" cx="82%" cy="36%" r="55%">
      <stop offset="0%" stop-color="${GOLD}" stop-opacity="0.2"/>
      <stop offset="100%" stop-color="${DARK}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="${DARK}"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <g stroke="${GOLD}" stroke-opacity="0.07" stroke-width="1">${lines.join('')}</g>
  ${placedMark(852, 58, 296, GOLD)}
  <rect x="76" y="84" width="46" height="4" fill="${GOLD}"/>
  <text x="140" y="92" fill="${GOLD}" font-family="DejaVu Sans Mono, monospace" font-size="18" letter-spacing="5">CAREER JOURNEY · PUBLIC LEARNING LOG</text>
  <text x="72" y="255" fill="${INK}" font-family="DejaVu Sans, Arial, sans-serif" font-size="104" font-weight="700" letter-spacing="-5">FRANCIS</text>
  <text x="72" y="362" fill="${INK}" font-family="DejaVu Sans, Arial, sans-serif" font-size="104" font-weight="700" letter-spacing="-5">NYORO<tspan fill="${GOLD}">.</tspan></text>
  <text x="78" y="438" fill="${MUTED}" font-family="DejaVu Sans, Arial, sans-serif" font-size="28">Building a career in Quantitative &amp; Security via MIT OpenCourseWare.</text>
  <line x1="78" y1="492" x2="620" y2="492" stroke="${GOLD}" stroke-opacity="0.3" stroke-width="1"/>
  <text x="78" y="538" fill="${GOLD}" font-family="DejaVu Sans Mono, monospace" font-size="18" letter-spacing="4">NAIROBI, KENYA</text>
  <text x="360" y="538" fill="${MUTED}" font-family="DejaVu Sans Mono, monospace" font-size="18" letter-spacing="4">QUANTITATIVE · SECURITY · RESEARCH</text>
</svg>
`;
}

async function main() {
  await fs.mkdir(BRAND, { recursive: true });
  await fs.mkdir(path.join(PUBLIC, 'og'), { recursive: true });

  const tile = roundedTile();
  const favicon = roundedTile({ role: false });

  await fs.writeFile(path.join(BRAND, 'khaos-k.svg'), plainMark(GOLD), 'utf8');
  await fs.writeFile(path.join(BRAND, 'khaos-k-navy.svg'), plainMark(NAVY), 'utf8');
  await fs.writeFile(path.join(BRAND, 'khaos-k-mono.svg'), plainMark('#000000'), 'utf8');
  await fs.writeFile(path.join(BRAND, 'khaos-k-rounded.svg'), tile, 'utf8');
  await fs.writeFile(
    path.join(BRAND, 'logo.svg'),
    horizontalLockup({ background: DARK, markFill: GOLD, nameFill: INK, subFill: GOLD, dividerFill: GOLD }),
    'utf8',
  );
  await fs.writeFile(
    path.join(BRAND, 'logo-light.svg'),
    horizontalLockup({ background: LIGHT, markFill: NAVY, nameFill: NAVY, subFill: BRONZE, dividerFill: BRONZE }),
    'utf8',
  );
  await fs.writeFile(path.join(BRAND, 'hero-k.svg'), heroSvg(), 'utf8');
  await fs.writeFile(path.join(PUBLIC, 'favicon.svg'), favicon, 'utf8');

  const icon = sharp(Buffer.from(tile));
  await icon.clone().resize(192, 192).png().toFile(path.join(PUBLIC, 'icon-192.png'));
  await icon.clone().resize(512, 512).png().toFile(path.join(PUBLIC, 'icon-512.png'));
  await icon.clone().resize(180, 180).png().toFile(path.join(PUBLIC, 'apple-touch-icon.png'));

  const og = Buffer.from(ogSvg());
  await sharp(og).png().toFile(path.join(PUBLIC, 'og', 'default.png'));
  await fs.writeFile(path.join(PUBLIC, 'og', 'default.svg'), og.toString('utf8'), 'utf8');

  console.log('Brand assets written from the traced Khaos Group mark (public/brand/khaos-k-mark.svg).');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
