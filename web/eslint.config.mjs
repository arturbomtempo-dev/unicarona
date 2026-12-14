import withNuxt from './.nuxt/eslint.config.mjs';

export default withNuxt(
    { ignores: ['coverage/**'] },
    {
        rules: {
            'vue/multi-word-component-names': 'off',
            'vue/require-default-prop': 'off',
            'vue/html-self-closing': 'off',
        },
    }
);
