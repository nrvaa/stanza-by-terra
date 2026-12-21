/**
 * Prepares the GitHub and Ko-fi marks for the site from the raw artwork
 * (black drawings on white, kept outside git in design/):
 *   design/github.png  → src/img/brand/github-mark.png   (octocat mark)
 *   design/kofi.png    → src/img/brand/kofi-mark.png     (the mug with the heart, no lettering)
 * The white background becomes transparent (flood fill from the edges, so the white
 * inside the mug stays) and the result is trimmed and scaled to 128 px tall.
 * The dark theme inverts them with a CSS filter (see apple.css), so one file is enough.
 *
 * Run: node scripts/make-brand-icons.mjs
 */
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const OUT = 'src/img/brand';
mkdirSync(OUT, { recursive: true });

async function cutout(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const isBg = (i) => data[i + 3] < 10 || Math.min(data[i], data[i + 1], data[i + 2]) >= 247;
  const seen = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => {
    const p = y * w + x;
    if (x < 0 || y < 0 || x >= w || y >= h || seen[p] || !isBg(p * 4)) return;
    seen[p] = 1;
    stack.push(p);
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const p = stack.pop();
    const x = p % w, y = (p / w) | 0;
    data[p * 4 + 3] = 0;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }
  return { data, w, h };
}

/** Columns that hold anything visible, as [start, end] runs. */
function runs({ data, w, h }) {
  const col = new Uint8Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 20) col[x] = 1;
  const out = [];
  let s = -1;
  for (let x = 0; x <= w; x++) {
    if (x < w && col[x]) { if (s < 0) s = x; } else if (s >= 0) { out.push([s, x - 1]); s = -1; }
  }
  return out;
}

async function save(img, name, crop) {
  let pipeline = sharp(img.data, { raw: { width: img.w, height: img.h, channels: 4 } });
  if (crop) pipeline = pipeline.extract(crop);
  const trimmed = await pipeline.png().toBuffer();
  await sharp(trimmed).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 }).resize({ height: 128 }).png({ compressionLevel: 9 }).toFile(`${OUT}/${name}`);
  console.log('wrote', `${OUT}/${name}`);
}

const gh = await cutout('design/github.png');
await save(gh, 'github-mark.png');

const kofi = await cutout('design/kofi.png');
const [mug] = runs(kofi); // first group of columns = the mug; the lettering comes after a gap
await save(kofi, 'kofi-mark.png', { left: 0, top: 0, width: mug[1] + 6, height: kofi.h });
