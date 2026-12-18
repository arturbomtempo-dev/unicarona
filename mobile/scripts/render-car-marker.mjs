import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
const width = 30 * scale;
const height = 60 * scale;
const browser =
    process.env.CHROME_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const variants = {
    light: {
        paint: tokens.foreground.light,
        glass: tokens['muted-foreground'].light,
        outline: tokens.background.light,
    },
    dark: {
        paint: tokens.foreground.dark,
        glass: tokens.foreground.light,
        outline: tokens.background.dark,
    },
};
const headlight = tokens.warning.dark;
const taillight = tokens.destructive.light;
const shadow = tokens.foreground.light;

const carSvg = ({ paint, glass, outline }) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 30 60">
  <defs>
    <radialGradient id="shadow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${shadow}" stop-opacity="0.35"/>
      <stop offset="1" stop-color="${shadow}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <ellipse cx="15" cy="31" rx="14.5" ry="29" fill="url(#shadow)"/>
  <path d="M2.8 13.6 L0.1 18.7 C-0.4 19.5 0.3 20.1 0.8 19.4 L3 17.4 Z" fill="${paint}" stroke="${outline}" stroke-width="0.6"/>
  <path d="M27.2 13.6 L29.9 18.7 C30.4 19.5 29.7 20.1 29.2 19.4 L27 17.4 Z" fill="${paint}" stroke="${outline}" stroke-width="0.6"/>
  <path d="M15 2 C21.5 2 26 4 26.6 9 C27.4 15 27.6 22 27.6 30 C27.6 39 27.3 47 26.6 52 C26 56.5 21.5 58 15 58 C8.5 58 4 56.5 3.4 52 C2.7 47 2.4 39 2.4 30 C2.4 22 2.6 15 3.4 9 C4 4 8.5 2 15 2 Z" fill="${paint}" stroke="${outline}" stroke-width="0.8"/>
  <path d="M3.5 8.6 C4.1 4.6 7 2.7 10.4 2.2 L10.6 4 C8 4.6 6 6.2 5.4 8.8 Z" fill="${headlight}"/>
  <path d="M26.5 8.6 C25.9 4.6 23 2.7 19.6 2.2 L19.4 4 C22 4.6 24 6.2 24.6 8.8 Z" fill="${headlight}"/>
  <path d="M3.3 51.6 C3.9 55.4 6.6 57.2 9.8 57.8 L10 56.2 C7.6 55.6 5.8 54.2 5.2 51.4 Z" fill="${taillight}"/>
  <path d="M26.7 51.6 C26.1 55.4 23.4 57.2 20.2 57.8 L20 56.2 C22.4 55.6 24.2 54.2 24.8 51.4 Z" fill="${taillight}"/>
  <path d="M6.4 21.5 C6.2 18 7 15.6 8 14.6 C12.6 13.2 17.4 13.2 22 14.6 C23 15.6 23.8 18 23.6 21.5 C18 20.2 12 20.2 6.4 21.5 Z" fill="${glass}"/>
  <path d="M7.2 44.5 C12.4 45.6 17.6 45.6 22.8 44.5 C23 47.2 22.4 49.4 21.4 50.4 C17.2 51.4 12.8 51.4 8.6 50.4 C7.6 49.4 7 47.2 7.2 44.5 Z" fill="${glass}"/>
  <path d="M4.3 23.6 L5.6 23 L5.9 32.2 L4.5 32.4 Z" fill="${glass}"/>
  <path d="M4.6 33.6 L5.9 33.4 L5.8 42 L4.5 42.6 Z" fill="${glass}"/>
  <path d="M25.7 23.6 L24.4 23 L24.1 32.2 L25.5 32.4 Z" fill="${glass}"/>
  <path d="M25.4 33.6 L24.1 33.4 L24.2 42 L25.5 42.6 Z" fill="${glass}"/>
</svg>`;

const work = mkdtempSync(join(tmpdir(), 'car-marker-'));
try {
    for (const [name, colors] of Object.entries(variants)) {
        const page = join(work, `${name}.html`);
        const output = join(root, 'assets/images', `car-marker-${name}.png`);
        writeFileSync(
            page,
            `<!doctype html><html><body style="margin:0;background:transparent">${carSvg(colors)}</body></html>`
        );
        execFileSync(browser, [
            '--headless',
            '--disable-gpu',
            '--hide-scrollbars',
            '--default-background-color=00000000',
            `--window-size=${width},${height}`,
            `--screenshot=${output}`,
            `file:///${page.replace(/\\/g, '/')}`,
        ]);
        console.log(`car-marker-${name}.png generated`);
    }
} finally {
    rmSync(work, { recursive: true, force: true });
}
