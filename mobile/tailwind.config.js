const nativewind = require('nativewind/preset');
const tokens = require('./src/theme/tailwind.tokens');

module.exports = {
    content: ['./src/**/*.{ts,tsx}'],
    presets: [nativewind],
    darkMode: 'class',
    corePlugins: { fontWeight: false },
    theme: {
        colors: tokens.colors,
        spacing: tokens.spacing,
        borderRadius: tokens.borderRadius,
        fontSize: tokens.fontSize,
        fontFamily: tokens.fontFamily,
        extend: {
            maxWidth: tokens.maxWidth,
        },
    },
    plugins: [tokens.fontWeightPlugin],
};
