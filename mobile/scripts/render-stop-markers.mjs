import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { color } from '../src/theme/tokens.ts';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const tokens = Object.fromEntries(
    Object.keys(color.light).map((name) => [
        name,
        { light: color.light[name], dark: color.dark[name] },
    ])
);
const scale = 3;
const size = 32 * scale;
const browser =
    process.env.CHROME_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const icons = {
    origin: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
    destination:
        '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a8 8 0 0 0-4 1"/>',
};

const markers = [];
for (const theme of ['light', 'dark']) {
    markers.push({
        name: `ride-origin-${theme}`,
        icon: icons.origin,
        fill: tokens.foreground[theme],
        stroke: tokens.background[theme],
        glyph: tokens.background[theme],
    });
    markers.push({
        name: `ride-destination-${theme}`,
        icon: icons.destination,
        fill: tokens.success[theme],
        stroke: tokens.background[theme],
        glyph: tokens['primary-foreground'][theme],
    });
}

const markerSvg = ({ icon, fill, stroke, glyph }) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">
  <circle cx="16" cy="16" r="15" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
  <g transform="translate(8 8) scale(0.6667)" fill="none" stroke="${glyph}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icon}</g>
</svg>`;

const work = mkdtempSync(join(tmpdir(), 'stop-markers-'));
try {
    for (const marker of markers) {
        const page = join(work, `${marker.name}.html`);
        const shot = join(work, `${marker.name}.png`);
        writeFileSync(
            page,
            `<!doctype html><html><body style="margin:0;background:transparent">${markerSvg(marker)}</body></html>`
        );
        execFileSync(browser, [
            '--headless',
            '--disable-gpu',
            '--hide-scrollbars',
            '--default-background-color=00000000',
            `--window-size=${size},${size}`,
            `--screenshot=${shot}`,
            `file:///${page.replace(/\\/g, '/')}`,
        ]);
        copyFileSync(shot, join(root, 'assets/images', `${marker.name}.png`));
        console.log(`${marker.name}.png generated`);
    }
} finally {
    rmSync(work, { recursive: true, force: true });
}
