import tailwindcss from '@tailwindcss/vite';

export default defineNuxtConfig({
    compatibilityDate: '2025-07-15',
    devtools: { enabled: true },
    ssr: true,

    modules: ['@nuxtjs/color-mode', '@nuxt/eslint'],

    components: [
        { path: '~/components/ui', pathPrefix: false, extensions: ['vue'] },
        { path: '~/components', pathPrefix: false, ignore: ['ui/**'] },
    ],

    css: ['@fontsource-variable/manrope', '~/assets/css/main.css'],

    vite: {
        plugins: [tailwindcss()],
    },

    colorMode: {
        classSuffix: '',
        preference: 'system',
        fallback: 'light',
        storageKey: 'unicarona-theme',
    },

    runtimeConfig: {
        apiProxyTarget: 'http://localhost:8000',
        webProxySecret: '',
        public: {
            useMock: false,
            designSystemEnabled: true,
        },
    },

    app: {
        head: {
            htmlAttrs: { lang: 'pt-BR' },
            title: 'UniCarona',
            meta: [
                {
                    name: 'description',
                    content: 'Caronas entre estudantes universitários, com preço acessível.',
                },
            ],
            link: [
                { rel: 'icon', href: '/favicon.ico', sizes: 'any' },
                { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/icon-192.png' },
                { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
            ],
        },
    },
});
