/**
 * Writes public/licenses.txt: the licenses of the third-party code that ships
 * inside Stanza (web bundle + desktop app). Run again after changing dependencies:
 *   npm run licenses
 * Identical license texts are printed once, with every package that uses them.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const LICENSE_FILE = /^(licen[cs]e|copying|notice)([-_.].*)?$/i;

/** @type {{name: string, version: string, license: string, texts: string[]}[]} */
const pkgs = [];

function licenseTexts(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => LICENSE_FILE.test(f))
    .sort()
    .map((f) => readFileSync(join(dir, f), 'utf8').replace(/\r\n/g, '\n').trim())
    .filter(Boolean);
}

/* npm: only what ends up in the browser bundle. Astro and Tailwind are build tools. */
const SHIPPED = ['pdfjs-dist', '@tauri-apps/plugin-dialog', '@tauri-apps/plugin-fs', '@tauri-apps/plugin-opener', 'lenis'];
const npmRoot = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
for (const d of Object.keys(npmRoot.dependencies)) if (d.startsWith('@fontsource/')) SHIPPED.push(d);
const seen = new Set();
const queue = [...SHIPPED];
while (queue.length) {
  const name = queue.shift();
  if (seen.has(name)) continue;
  seen.add(name);
  const dir = join(root, 'node_modules', name);
  if (!existsSync(join(dir, 'package.json'))) continue;
  const pj = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  pkgs.push({ name: pj.name, version: pj.version, license: pj.license ?? 'see text', texts: licenseTexts(dir) });
  queue.push(...Object.keys(pj.dependencies ?? {}));
}

/* Rust: every crate compiled into the Windows app. */
const meta = JSON.parse(
  execFileSync(
    'cargo',
    ['metadata', '--format-version', '1', '--manifest-path', join(root, 'src-tauri', 'Cargo.toml'), '--filter-platform', 'x86_64-pc-windows-msvc'],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  ),
);
const byId = new Map(meta.packages.map((p) => [p.id, p]));
const nodes = new Map(meta.resolve.nodes.map((n) => [n.id, n]));
const reach = new Set();
const stack = [meta.resolve.root];
while (stack.length) {
  const id = stack.pop();
  if (reach.has(id)) continue;
  reach.add(id);
  for (const d of nodes.get(id)?.deps ?? []) {
    if (d.dep_kinds.some((k) => k.kind !== 'dev')) stack.push(d.pkg);
  }
}
reach.delete(meta.resolve.root);
for (const id of reach) {
  const p = byId.get(id);
  pkgs.push({ name: p.name, version: p.version, license: p.license ?? 'see text', texts: licenseTexts(dirname(p.manifest_path)) });
}

pkgs.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));

/* Group packages by identical license text. */
const groups = new Map();
for (const p of pkgs) {
  const key = p.texts.length ? p.texts.join('\n\n----\n\n') : `(no license file shipped; declared license: ${p.license})`;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(p);
}

const rule = '='.repeat(78);
let out = `Stanza by Terra Interactive: open-source licenses\n${rule}\n\n`;
out += 'Stanza itself is released under the MIT License (see the LICENSE file in the source repository).\n';
out += `It includes the following ${pkgs.length} third-party packages, used under their own licenses.\n\n`;
for (const p of pkgs) out += `  ${p.name} ${p.version}  (${p.license})\n`;
out += `\nUI snippets adapted from uiverse.io are used under the MIT License.\n`;
for (const [text, list] of groups) {
  out += `\n\n${rule}\n${list.map((p) => `${p.name} ${p.version}`).join(', ')}\n${rule}\n\n${text}\n`;
}
writeFileSync(join(root, 'public', 'licenses.txt'), out);
console.log(`licenses.txt: ${pkgs.length} packages, ${groups.size} distinct texts, ${(out.length / 1024).toFixed(0)} KB`);
