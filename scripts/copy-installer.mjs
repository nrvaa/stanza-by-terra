// The landing page's download buttons serve the installers in public/downloads/:
//   Windows: Stanza-Setup.exe (NSIS)    macOS (Apple Silicon): Stanza-mac-arm64.dmg
//   node scripts/copy-installer.mjs         copy the freshly built installer for this OS there (after `tauri build`)
//   node scripts/copy-installer.mjs --strip  remove them from dist/, so the desktop app doesn't bundle its own installer
import fs from 'node:fs';
import path from 'node:path';

if (process.argv.includes('--strip')) {
  fs.rmSync('dist/downloads', { recursive: true, force: true });
  process.exit(0);
}

const { version } = JSON.parse(fs.readFileSync('src-tauri/tauri.conf.json', 'utf8'));

// Where `tauri build` puts the installer, how to recognise it, and where it goes.
const mac = {
  // `tauri build --target aarch64-apple-darwin` writes under target/<triple>/, a plain build under target/.
  dirs: ['src-tauri/target/aarch64-apple-darwin/release/bundle/dmg', 'src-tauri/target/release/bundle/dmg'],
  match: (f) => f.endsWith('_aarch64.dmg') && f.includes(`_${version}_`),
  out: 'public/downloads/Stanza-mac-arm64.dmg',
};
const win = {
  dirs: ['src-tauri/target/release/bundle/nsis'],
  match: (f) => f.endsWith('-setup.exe') && f.includes(`_${version}_`),
  out: 'public/downloads/Stanza-Setup.exe',
};
const { dirs, match, out } = process.platform === 'darwin' ? mac : win;

const dir = dirs.find((d) => fs.existsSync(d) && fs.readdirSync(d).some(match));
if (!dir) throw new Error(`No installer for version ${version} in ${dirs.join(' or ')}`);
const file = fs.readdirSync(dir).find(match);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.copyFileSync(path.join(dir, file), out);
console.log(`Copied ${file} -> ${out} (${(fs.statSync(out).size / 1048576).toFixed(1)} MB)`);
