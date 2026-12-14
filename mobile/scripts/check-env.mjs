import { existsSync, readFileSync } from 'node:fs';

const readKeys = (path) =>
    new Set(
        readFileSync(path, 'utf8')
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter((line) => line && !line.startsWith('#') && line.includes('='))
            .map((line) => line.split('=')[0].trim())
    );

if (!existsSync('.env.example')) process.exit(0);

if (!existsSync('.env')) {
    console.error(
        "The .env file is missing. Run 'Copy-Item .env.example .env' (Windows) or 'cp .env.example .env' (Mac and Linux)."
    );
    process.exit(1);
}

const expected = readKeys('.env.example');
const present = readKeys('.env');
if (existsSync('.env.local')) for (const key of readKeys('.env.local')) present.add(key);

const missing = [...expected].filter((key) => !present.has(key));
if (missing.length > 0) {
    console.error(`Missing from your .env: ${missing.join(', ')}.`);
    console.error('Compare it with .env.example or ask the team group for the updated .env.');
    process.exit(1);
}
