/**
 * The Mac app icon (src-tauri/icons/icon.icns) from the Stanza mark (src/img/Frame 25.png:
 * the red square with the white "S").
 *
 * macOS expects an icon shaped like its rounded square ("squircle") on Apple's icon grid:
 * an 824 × 824 body centred on a 1024 × 1024 canvas. A plain full-bleed square doesn't
 * fit that shape, and macOS 26 then shrinks it onto a grey plate. So the mark fills the
 * whole squircle, edge to edge, and the corners outside it are transparent.
 *
 * Windows keeps its own icon (icons/icon.ico), which this script doesn't touch.
 *
 * Run: node scripts/make-mac-icon.mjs   (macOS only: uses iconutil)
 */
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SRC = 'src/img/Frame 25.png';
const OUT = 'src-tauri/icons/icon.icns';
const CANVAS = 1024;
const BODY = 824; // Apple's macOS icon grid
const INSET = (CANVAS - BODY) / 2;

/** Apple's continuous-corner rounded square, close enough: a superellipse with n = 5. */
function squirclePath(size, offset, n = 5, steps = 720) {
  const a = size / 2;
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * 2 * Math.PI;
    const c = Math.cos(t), s = Math.sin(t);
    const x = offset + a + a * Math.sign(c) * Math.abs(c) ** (2 / n);
    const y = offset + a + a * Math.sign(s) * Math.abs(s) ** (2 / n);
    pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
}

const mask = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS}" height="${CANVAS}"><path d="${squirclePath(BODY, INSET)}" fill="#fff"/></svg>`,
);

// The mark, scaled to the body and placed on the transparent canvas, then cut to the squircle.
const body = await sharp(SRC).resize(BODY, BODY).png().toBuffer();
const icon = await sharp({ create: { width: CANVAS, height: CANVAS, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([
    { input: body, left: INSET, top: INSET },
    { input: mask, blend: 'dest-in' },
  ])
  .png()
  .toBuffer();

// Every size macOS asks for, then iconutil packs them into the .icns.
const set = path.join(tmpdir(), `stanza-${process.pid}.iconset`);
rmSync(set, { recursive: true, force: true });
mkdirSync(set);
for (const s of [16, 32, 128, 256, 512]) {
  await sharp(icon).resize(s, s).png().toFile(path.join(set, `icon_${s}x${s}.png`));
  await sharp(icon).resize(s * 2, s * 2).png().toFile(path.join(set, `icon_${s}x${s}@2x.png`));
}
execFileSync('iconutil', ['-c', 'icns', '-o', OUT, set]);
rmSync(set, { recursive: true, force: true });
console.log('wrote', OUT);
