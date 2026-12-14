import { defineVitestProject } from '@nuxt/test-utils/config';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const NUXT_TESTS = 'app/**/*.nuxt.test.ts';

export default defineConfig({
    test: {
        projects: [
            {
                resolve: {
                    alias: {
                        '@': fileURLToPath(new URL('./app', import.meta.url)),
                        '#shared': fileURLToPath(new URL('./shared', import.meta.url)),
                    },
                },
                test: {
                    name: 'unit',
                    environment: 'node',
                    include: ['app/**/*.test.ts', 'shared/**/*.test.ts', 'server/**/*.test.ts'],
                    exclude: [NUXT_TESTS],
                },
            },
            await defineVitestProject({
                test: {
                    name: 'nuxt',
                    environment: 'nuxt',
                    include: [NUXT_TESTS],
                    testTimeout: 15_000,
                    hookTimeout: 30_000,
                    environmentOptions: { nuxt: { domEnvironment: 'happy-dom' } },
                },
            }),
        ],
        coverage: {
            provider: 'v8',
            include: ['app/**/*.{ts,vue}', 'shared/**/*.ts', 'server/**/*.ts'],
            exclude: ['app/**/__tests__/**', 'app/lib/design-tokens.ts'],
            reporter: ['text-summary', 'html', 'json-summary'],
            reportsDirectory: 'coverage',
        },
    },
});
