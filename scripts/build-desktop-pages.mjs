// Builds the Bani Controller (/control) and Sangat Sync (/sync) pages as plain
// files for the desktop app, which serves them to phones on its Wi-Fi so they
// work with no internet. Same components and styles as the site (see
// `desktopPages` in next.config.js).
//
// The desktop's own build runs this on a checkout of the commit it pins
// (sttm-desktop: packaging/build-desktop-pages.js), so each desktop release
// carries the pages it was tested with. The site doesn't host them.
//
// Output:
//   desktop-pages/manifest.json   version + every file's SHA-256
//   desktop-pages/control.html, sync.html, presenter.html (the controller's
//   projector preview), _next/…, assets/…

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const built = join(root, '.next-desktop');
const out = join(root, 'desktop-pages');

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
const toUrlPath = (path, base) => relative(base, path).split(sep).join('/');

// Start clean, so nothing from the last run is left in the output.
rmSync(out, { recursive: true, force: true });
rmSync(built, { recursive: true, force: true });
execFileSync(process.execPath, [join(root, 'node_modules', 'next', 'dist', 'bin', 'next'), 'build'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, STTM_DESKTOP_PAGES: '1' },
});

// The pages (only the desktop routes are built) and the code they load.
const keep = new Set(
  walk(built)
    .map((path) => toUrlPath(path, built))
    .filter((path) => /^[^/]+\.(html|txt)$/.test(path) || path === 'favicon.ico' || path.startsWith('_next/static/')),
);

// Files from public/ that the pages ask for: fonts, icons, images.
const PUBLIC_REF = /\/(assets\/[A-Za-z0-9_\-./]+\.[A-Za-z0-9]+)/g;
for (const path of [...keep].filter((p) => /\.(html|js|css|txt)$/.test(p))) {
  for (const [, ref] of readFileSync(join(built, path), 'utf8').matchAll(PUBLIC_REF)) {
    if (existsSync(join(built, ref))) keep.add(ref);
  }
}

mkdirSync(out, { recursive: true });
const files = {};
for (const path of [...keep].sort()) {
  cpSync(join(built, path), join(out, path));
  files[path] = createHash('sha256').update(readFileSync(join(out, path))).digest('hex');
}
const version = createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 16);
writeFileSync(join(out, 'manifest.json'), `${JSON.stringify({ version, builtAt: new Date().toISOString(), files }, null, 2)}\n`);
rmSync(built, { recursive: true, force: true });

const bytes = Object.keys(files).reduce((sum, path) => sum + statSync(join(out, path)).size, 0);
console.log(`Desktop pages: ${Object.keys(files).length} files, ${(bytes / 1024 / 1024).toFixed(1)} MB, version ${version}`);
