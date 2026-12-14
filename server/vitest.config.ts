import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [tsconfigPaths()],
    test: {
        globals: true,
        root: './',
        include: ['**/*.spec.ts'],
        testTimeout: 15_000,
        hookTimeout: 60_000,
        maxWorkers: 4,
        coverage: {
            provider: 'v8',
            include: ['src/**/*.ts'],
            exclude: ['src/**/*.spec.ts', 'src/testing/**'],
            reporter: ['text-summary', 'html', 'json-summary'],
            reportsDirectory: 'coverage',
        },
    },
});
