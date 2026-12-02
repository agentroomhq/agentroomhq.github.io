import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { screenshot, magick, tmpDir } from './chrome.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'public');

const FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><style>@media (prefers-color-scheme:light){.t{stroke:#D3CEC4}}</style><rect class="t" x="1.5" y="1.5" width="29" height="29" rx="8" fill="#0E1013" stroke="#2C313A"/><path d="M11 30.5V18a5 5 0 0 1 10 0v12.5z" fill="#FFB547"/><circle cx="24" cy="8" r="2" fill="#3DDC97"/></svg>
`;
const TILE = '<rect x="1.5" y="1.5" width="29" height="29" rx="8" fill="#0E1013" stroke="#2C313A"/><path d="M11 30.5V18a5 5 0 0 1 10 0v12.5z" fill="#FFB547"/><circle cx="24" cy="8" r="2" fill="#3DDC97"/>';
const FULL = '<rect width="32" height="32" fill="#0E1013"/><g transform="translate(16 16) scale(1.2) translate(-16 -16)"><path d="M11 40V18a5 5 0 0 1 10 0v22z" fill="#FFB547"/><circle cx="24" cy="8" r="2" fill="#3DDC97"/></g>';
const MASKABLE = '<rect width="32" height="32" fill="#0E1013"/><g transform="translate(16 17) scale(.85) translate(-16 -16)"><path d="M11 40V18a5 5 0 0 1 10 0v22z" fill="#FFB547"/><circle cx="23" cy="9" r="2" fill="#3DDC97"/></g>';

const page = (inner) => `<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block;width:512px;height:512px}</style></head><body><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${inner}</svg></body></html>`;

const tmp = tmpDir('agentroom-icons-');
const render = (inner, name) => {
  const out = path.join(tmp, name);
  screenshot(page(inner), out, 512, 512, { transparent: true });
  return out;
};

fs.writeFileSync(path.join(PUB, 'favicon.svg'), FAVICON);
const tile = render(TILE, 'tile.png');
const full = render(FULL, 'full.png');
const mask = render(MASKABLE, 'mask.png');
const png = (src, size, dst) => magick(src, '-background', '#0E1013', '-alpha', 'remove', '-alpha', 'off', '-filter', 'Lanczos', '-resize', `${size}x${size}`, '-strip', '-define', 'png:compression-level=9', path.join(PUB, dst));
png(full, 180, 'apple-touch-icon.png');
png(full, 192, 'icon-192.png');
png(full, 512, 'icon-512.png');
png(mask, 512, 'icon-maskable-512.png');
magick(tile, '-define', 'icon:auto-resize=32,16', path.join(PUB, 'favicon.ico'));
fs.rmSync(tmp, { recursive: true, force: true });
for (const f of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) {
  console.log(f, fs.statSync(path.join(PUB, f)).size, 'bytes');
}
