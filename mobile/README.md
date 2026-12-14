# UniCarona Mobile

Android app for university carpooling. Expo SDK 57, React Native, Expo Router, TypeScript and NativeWind 4, with design tokens generated from the project's design system.

The app uses push notifications (FCM) and other native libraries, so it **does not run on Expo Go**. It runs on a development build (dev client).

## Summary and notifications

The **Resumo** tab (`/painel`) shows the driver or passenger metrics and lets you query both roles without changing the account's perspective. The data comes from `GET /api/metrics/me`: completed rides, passengers transported, average rating received and total earned or spent. The average appears as "Sem avaliações" when there are no scores. The Profile uses the same data for its indicators and offers access to the summary. The driver's Home shows passengers transported and earnings for the current month in São Paulo, by ride completion date. A metrics failure does not hide the trips.

The boarding reminder arrives as an Android push 10 minutes before departure and opens Trips when tapped. The app has no bells or internal notification inbox. The **Notificações** row of the Profile stays on Android to enable the permission and register the device; the `/notificacoes` screen also remains in the onboarding. The old notification inbox wireframes are historical reference only.

## Prerequisites

- Node.js LTS (24 or later), npm and Git
- A development APK installed on the phone or emulator, or the environment to build one
- On Mac: JDK 17 and Android Studio with an arm64 emulator

## Running (day to day)

With the development APK already installed:

```powershell
cd mobile
npm ci
Copy-Item .env.example .env
npm start
```

On Mac and Linux, replace the third line with `cp .env.example .env`. Always use `npm start` and not `npx expo start`: `npm` first runs a script that checks whether your `.env` has every variable from `.env.example`. Open the app on the device and it connects to Metro.

Changed the `.env`? Stop Metro and start it with `npm start -- -c` (`-c` clears the cache; without it the old value stays).

## Environment variables

| Variable               | What it is for                                                                                                         |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_API_URL`  | Backend base URL, with the `/api` prefix. Android emulator: `10.0.2.2`. Phone over USB: `localhost` with `adb reverse` |
| `EXPO_PUBLIC_USE_MOCK` | `true` makes the app answer with sample data, without calling the backend                                              |

`.env.local` overrides `.env`: use it for what is only yours (such as your network IP). `EXPO_PUBLIC_*` variables are bundled into the app: never put secrets in them.

## Scripts

| Command                | What it does                                      |
| ---------------------- | ------------------------------------------------- |
| `npm start`            | Metro for the dev client (checks the `.env`)      |
| `npm run lint`         | ESLint                                            |
| `npm run lint:tokens`  | Fails on literal colors, fonts or sizes in `src/` |
| `npm run tokens:check` | Fails if the generated files are out of date      |
| `npm run tokens:build` | Regenerates the generated token files             |
| `npm run typecheck`    | Type checking                                     |
| `npm test`             | Tests with jest-expo                              |
| `npm run test:cov`     | Tests with a coverage report in `coverage/`       |
| `npm run format`       | Formats with Prettier                             |

The `tokens:*` and `lint:tokens` scripts depend on the design system package (`../design-system`), which lives outside this folder.

## Structure

```
src/
  app/            routes (Expo Router)
    (auth)/       login, cadastro
    (tabs)/       inicio, buscar, corrida, publicar, solicitacoes, painel, perfil
    perfil/       editar, senha (screens stacked over the profile)
    carteira/     nova (shell)
    ajuda.tsx     help center (modal)
    localizacao.tsx, notificacoes.tsx  permissions requested right after sign-up (notifications also opens from the Profile)
    dev/          screen opened by the floating button (design system guide and lab)
  components/
    ui/           Text, Button, Input, PasswordInput, FormField, Toaster, Select, ActionSheet, Avatar, AvatarPicker, ListTile, SegmentedControl, PasswordStrength, Card, Badge, Screen, GlassCard, GradientView, HeroCard, SearchAutocomplete, Calendar, DatePicker
    (root)        BrandMark, AuthHeading, HealthCard, PermissionStep
  dev/            floating button, token guide and component lab (see `env.devTools`)
  hooks/          use-theme, use-mode, use-session, use-debounce, use-search, use-device-notifications
  lib/            api, api-client, auth-api, session-tokens, login-form, sign-up-form, profile-form, password-form, password-strength, phone, universities, avatar-image, user-display, help-center, routes, users-api, device-location, device-notifications, env, cn, calendar, highlight, theme-preference
  theme/          tokens.ts and tailwind.tokens.js (GENERATED)
scripts/          check-env.mjs, doctor-windows.ps1, generate-icons.py and the marker renderers
```

The tabs change with the mode (the account is single): a passenger sees Início, Buscar, Viagens, Resumo and Perfil; a driver sees Início, Oferecer, Caronas, Resumo and Perfil. The mode is switched in the "Escolha uma perspectiva" card of the Profile tab.

## Floating button and component lab

On development builds and on the team APK (the EAS `preview` profile, which turns on `EXPO_PUBLIC_DEV_TOOLS`), a round button with a test tube icon sits over every screen. Drag it with your finger to where it does not get in the way; tap it to open the "Para devs" screen. The flag is `env.devTools` (`src/lib/env.ts`): the `production` profile, reserved for the store, does not turn it on and the button disappears. The screen has two tabs:

- **Design system:** colors, typography, buttons, fields, badges and effects in the light and dark themes (the sun and moon button at the top switches the theme). It is also the smoke test of the build.
- **Lab:** a catalog of the components in `src/components`, in alphabetical order, each with a description, a usage example and a demo with variants and states. The letter bar on the right side scrolls to the component: drag your finger along it.

**When you create a new component, register it in the lab** in `src/dev/lab/registry.tsx`: name, description, usage and a demo function. The alphabetical order and the side index update on their own. The Profile also has a button to open the screen.

## Running on the iPhone simulator (Mac)

The project focuses on Android, but Mac users can check the screens on the iPhone simulator, for free. Installing on a real iPhone or publishing to the App Store requires the paid Apple developer account and is not part of the project.

Once only:

1. Install Xcode from the App Store, open it once to accept the license and download an iOS simulator (Settings, Components).
2. Install CocoaPods: `brew install cocoapods`.
3. With Metro running (`npm start`), build and install the development app on the simulator, in another terminal: `npx expo run:ios --no-bundler`. The first build takes several minutes; the `ios/` folder is generated and stays out of Git, like `android/`.

Day to day, with the app already installed: `npm start` and press `i`.

The API URL in `.env` is the Android emulator one (`10.0.2.2`). On the iPhone the app swaps that address for `localhost` on its own (`src/lib/env.ts`), so the same `.env` serves both. A new native library or a change to `app.config.ts` also requires rebuilding the iOS app.

## Android navigation bar (immersive mode)

The app hides the system navigation buttons (back, home and recents) so the app's tab bar does not sit on top of them. To use the buttons, swipe from the bottom up: they appear over the app for a few seconds and disappear on their own, without pushing the tab bar. This comes from `expo-navigation-bar` (a plugin with `hidden: true` in `app.config.ts` and the `<NavigationBar hidden />` component in `src/app/_layout.tsx`). On phones with gesture navigation the effect is smaller, because there are no buttons. To turn it off, remove the plugin and the component. Since it is a native library, it requires a new native build.

## App icon

The original artwork lives at `assets/branding/icon-source.webp`. To change the icon, replace that file and run `python scripts/generate-icons.py` (Python 3 with Pillow and numpy). The script generates, in `assets/images`, the icon, the Android adaptive icon (foreground and background), the monochrome theme silhouette, the splash image and the favicon, the versions with the "DEV" badge for the development app and the website icons in `../web/public`. Android crops the adaptive icon and only guarantees the center (about 61% of the area), so the "U" is smaller in the foreground. Changing the icon requires a new native build.

## How to add a screen

1. Create the file in `src/app/` (for example `src/app/(tabs)/carteira.tsx`). To appear in the tabs, register it in `src/app/(tabs)/_layout.tsx`.
2. Wrap the content in `<Screen title="..." description="...">`.
3. Use only token classes (`bg-card`, `text-muted-foreground`, `rounded-3xl`, `h-control-lg`). `npm run lint:tokens` rejects the rest.
4. To call the backend, use `api` from `src/lib/api.ts`. Never `fetch` directly.

## When I need a new build

| What changed                                                                | New native build?  |
| --------------------------------------------------------------------------- | ------------------ |
| TypeScript code, styles, images inside `src/`                               | No, reload the app |
| Native library (any package with native code)                               | Yes                |
| `app.config.ts` (name, icon, permissions, plugins, `expo-build-properties`) | Yes                |
| Expo SDK version                                                            | Yes                |

Before merging a pull request that falls on one of the "Yes" rows, notify whoever generates the APK. After changing `app.config.ts` or `UNICARONA_ABIS`, run `npx expo prebuild --platform android --clean` before building.

## AI tools

For those who use Claude Code, the official Expo plugin brings skills for design system, Expo Router and dev client, and registers the Expo MCP server: `claude plugin install expo@claude-plugins-official`. For other tools: `npx skills add expo/skills`.

## Common problems

- **"Missing from your .env"**: the `.env` is out of date. Compare it with `.env.example` or ask the team for the updated file.
- **The app opens but cannot find Metro**: run `adb reverse tcp:8081 tcp:8081` (phone over USB) and check that the phone and the computer are on the same network.
- **Server card shows Indisponível**: the backend is not up at the URL in `.env`. The API answers at `/api/health` on port 8000. On the emulator use `http://10.0.2.2:8000/api`. On a phone over USB, the most stable way is `adb reverse tcp:8000 tcp:8000` and `EXPO_PUBLIC_API_URL=http://localhost:8000/api` in `.env.local` (it does not depend on the Wi-Fi IP). With `EXPO_PUBLIC_USE_MOCK=true` the card shows online without the backend.
- **The build fails when linking C++ (`undefined symbol: std::__ndk1::mutex::lock()`)**: there is a space in some build path. On Windows, the SDK, the Gradle cache and the project cannot contain spaces (use `C:\Android` and `C:\g`).
- **`No development build ... is installed` on `npm start`**: the Dev app has not been installed yet. Build it once with `npx expo run:android` or install the team APK.
- **`No development build ... for iOS` when pressing `i` in Metro**: the development app has not been built on the simulator yet. Follow "Running on the iPhone simulator (Mac)" above.
- **`xcrun simctl openurl ... Operation timed out` when running `npm start`**: the iPhone simulator was still off, and the boot itself (a cold boot) took longer than the time `expo start` waits before trying to open the link. It is not a code error. Open Simulator.app and let the iPhone reach the home screen before running `npm start` (or press `i` again in Metro after it finishes booting); on a busy machine (little free memory), the boot takes longer and the problem is more common.
- **`adb protocol fault (couldn't read status length)` and the emulator closes**: the emulator was shut down (window closed, out of memory or the process killed in the terminal) while adb was talking to it. Open it again with `emulator -avd Pixel_8` or through Android Studio and check with `adb devices`. If it persists, restart adb: `adb kill-server && adb start-server`.
- **Build errors on Windows**: run `powershell -ExecutionPolicy Bypass -File scripts\doctor-windows.ps1`.
