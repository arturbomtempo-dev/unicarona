module.exports = {
    preset: 'jest-expo',
    setupFiles: ['react-native-css-interop/test/setup'],
    moduleNameMapper: {
        '^lucide-react-native$':
            '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
    },
    transformIgnorePatterns: [
        'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|nativewind|react-native-css-interop|lucide-react-native|standard-navigation)',
    ],
    collectCoverageFrom: [
        'src/**/*.{ts,tsx}',
        '!src/**/__tests__/**',
        '!src/**/*.test.{ts,tsx}',
        '!src/dev/**',
        '!src/theme/tokens.ts',
    ],
    coverageReporters: ['text-summary', 'html', 'json-summary'],
    coverageDirectory: 'coverage',
};
