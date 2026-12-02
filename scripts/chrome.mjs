import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const CANDIDATES = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
].filter(Boolean);

export const CHROME = CANDIDATES.find((c) => fs.existsSync(c));

export function tmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

export function screenshot(html, out, width, height, { transparent = false } = {}) {
  if (!CHROME) throw new Error('Chrome not found. Set CHROME to its binary path.');
  const dir = tmpDir('agentroom-shot-');
  const file = path.join(dir, 'page.html');
  fs.writeFileSync(file, html);
  const args = [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    `--user-data-dir=${path.join(dir, 'profile')}`, `--window-size=${width},${height}`, '--force-device-scale-factor=1',
    '--virtual-time-budget=2000', `--screenshot=${out}`,
  ];
  if (transparent) args.push('--default-background-color=00000000');
  execFileSync(CHROME, [...args, pathToFileURL(file).href], { stdio: 'pipe' });
  fs.rmSync(dir, { recursive: true, force: true });
}

export function magick(...args) {
  return execFileSync('magick', args, { stdio: 'pipe' }).toString();
}
