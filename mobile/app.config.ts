import { existsSync, readFileSync } from 'node:fs';

import type { ExpoConfig } from 'expo/config';

import pkg from './package.json';

const abis = (process.env.UNICARONA_ABIS ?? 'arm64-v8a,x86_64')
    .split(',')
    .map((abi: string) => abi.trim());

const IS_WINDOWS = process.platform === 'win32';

const IS_DEV = (process.env.APP_VARIANT ?? 'development') === 'development';
const RELEASE_PACKAGE = 'br.com.unicarona.app';
const androidPackage = IS_DEV ? `${RELEASE_PACKAGE}.dev` : RELEASE_PACKAGE;
const iosBundleIdentifier = androidPackage;
const iconSuffix = IS_DEV ? '-dev' : '';

const googleServices = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json';
function resolveGoogleServicesFile(): string | undefined {
    if (!existsSync(googleServices)) {
        if (process.env.EAS_BUILD === 'true' || process.env.GOOGLE_SERVICES_JSON) {
            throw new Error(
                'GOOGLE_SERVICES_JSON is missing. Configure the Firebase file in the selected EAS environment.'
            );
        }
        return undefined;
    }
    let firebase: {
        client?: { client_info?: { android_client_info?: { package_name?: string } } }[];
    } | null;
    try {
        firebase = JSON.parse(readFileSync(googleServices, 'utf8'));
    } catch {
        throw new Error('Invalid Firebase configuration. Provide a valid google-services.json.');
    }
    if (
        !Array.isArray(firebase?.client) ||
        !firebase.client.some(
            (client) => client?.client_info?.android_client_info?.package_name === androidPackage
        )
    ) {
        throw new Error(
            `Firebase configuration does not contain Android package ${androidPackage}.`
        );
    }
    return googleServices;
}

const config: ExpoConfig = {
    name: IS_DEV ? 'UniCarona Dev' : 'UniCarona',
    slug: 'unicarona',
    owner: 'unicarona-puc',
    version: pkg.version,
    orientation: 'portrait',
    scheme: IS_DEV ? 'unicarona-dev' : 'unicarona',
    icon: `./assets/images/icon${iconSuffix}.png`,
    userInterfaceStyle: 'automatic',
    ios: {
        bundleIdentifier: iosBundleIdentifier,
        supportsTablet: false,
    },
    android: {
        package: androidPackage,
        googleServicesFile: resolveGoogleServicesFile(),
        adaptiveIcon: {
            backgroundImage: `./assets/images/android-icon-background${iconSuffix}.png`,
            foregroundImage: `./assets/images/android-icon-foreground${iconSuffix}.png`,
            monochromeImage: `./assets/images/android-icon-monochrome${iconSuffix}.png`,
        },
        predictiveBackGestureEnabled: false,
    },
    plugins: [
        'expo-router',
        ['expo-notifications', { defaultChannel: 'unicarona' }],
        [
            'expo-splash-screen',
            {
                image: './assets/images/splash-icon.png',
                imageWidth: 160,
                backgroundColor: '#f9f8fd',
                dark: { backgroundColor: '#0d0c13' },
            },
        ],
        ['expo-navigation-bar', { hidden: true }],
        'expo-sqlite',
        '@maplibre/maplibre-react-native',
        [
            'expo-location',
            {
                locationWhenInUsePermission:
                    'Permitir que o UniCarona use sua localização para os passageiros acompanharem a corrida.',
                locationAlwaysAndWhenInUsePermission:
                    'Permitir que o UniCarona continue enviando sua localização aos passageiros com o app minimizado durante a corrida.',
                isAndroidBackgroundLocationEnabled: true,
                isAndroidForegroundServiceEnabled: true,
            },
        ],
        [
            'expo-image-picker',
            {
                photosPermission:
                    'Permitir que o UniCarona acesse suas fotos para escolher a foto de perfil.',
                cameraPermission:
                    'Permitir que o UniCarona acesse a câmera para tirar a foto de perfil.',
            },
        ],
        [
            'expo-build-properties',
            {
                android: {
                    buildArchs: abis,
                    ...(IS_WINDOWS ? { cmakeVersion: '3.31.6' } : {}),
                    ...(IS_WINDOWS ? { usePrecompiledHeaders: true } : {}),
                },
                ios: { enableSceneSupport: true },
            },
        ],
    ],
    extra: { eas: { projectId: '25954f77-53f8-447e-91e1-d4a29aac82ea' } },
    experiments: { typedRoutes: true },
};

export default config;
