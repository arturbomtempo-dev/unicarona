# UniCarona Web

Student web dashboard. Nuxt 4, TypeScript, Tailwind 4 and shadcn-vue, with design tokens generated from the project's design system.

## Personal metrics

The summary page (`/painel`) shows the driver or passenger summary, with completed rides, passengers transported, average rating received and total earned or spent. `GET /api/metrics/me` returns only the authenticated user's data in both roles. Selecting a role on the page does not change the account's perspective. The Profile uses the same API for the real average and count and links to the summary page. Without ratings, the average appears as "Sem avaliações"; failures offer a retry action.

Values come from paid local payments of completed rides, without querying Asaas, and are formatted as reais from cents. The driver's total is net of fees; the passenger's includes the full amount paid.

## Prerequisites

- Node.js LTS (24 or later) and npm
- Git

## Running

```powershell
cd web
npm ci
Copy-Item .env.example .env
npm run dev
```

On Mac and Linux, replace the third line with `cp .env.example .env`. The site opens at `http://localhost:3000`. `npm run dev` first checks that your `.env` has every variable from `.env.example` and tells you which one is missing.

## Environment variables

| Variable                            | What it is for                                                                                            |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `NUXT_API_PROXY_TARGET`             | API address, without `/api` (default `http://localhost:8000`). Only the server uses it                    |
| `NUXT_WEB_PROXY_SECRET`             | Secret shared with the API (`WEB_PROXY_SECRET` there), so it accepts the visitor IP. Empty in development |
| `NUXT_PUBLIC_USE_MOCK`              | `true` makes the site answer with sample data, without calling the backend                                |
| `NUXT_PUBLIC_DESIGN_SYSTEM_ENABLED` | `false` hides the `/design-system` page (use it in production)                                            |

`NUXT_PUBLIC_*` variables go into the browser's JavaScript: never put secrets in them. Changed the `.env`? Restart `npm run dev`.

## Authentication

Login follows the BFF pattern (the site's server sits between the browser and the API):

1. The browser never talks to the API directly. It calls `/api/...` on the site itself, and the Nuxt server forwards the request (`server/api/[...path].ts`). That way the session cookies belong to the site itself, even with the site on Vercel and the API on Render (cookies from another domain would be blocked by Safari and Firefox).
2. On login, the API returns the tokens in `HttpOnly` cookies, `SameSite=Lax` and `Secure` in production. The page's JavaScript cannot read them, which protects against theft through XSS. No token goes to `localStorage`.
3. When a page opens, the `auth.global.ts` middleware checks the session on the server (`GET /users/me` with the request cookies). A private page without a session responds with a redirect to `/login?redirect=...`, without sending its HTML. Private page responses carry `Cache-Control: private, no-store`.
4. The access token lasts 1 hour. Once expired, the client renews it on its own with the refresh token (on the server or in the browser) and repeats the call. If the renewal fails, the user goes back to login with the notice "Sua sessão expirou.".
5. Every page is private by default. Login, sign-up and the home page use `auth: 'guest'`; the design system uses `auth: 'public'`. See `AGENTS.md`, section "Authentication and private routes".
6. The proxy forwards the visitor's IP to the API with the `NUXT_WEB_PROXY_SECRET` secret (the same as the API's `WEB_PROXY_SECRET`), so the login attempt limit keeps applying per person.

## Scripts

| Command                | What it does                                      |
| ---------------------- | ------------------------------------------------- |
| `npm run dev`          | Development server                                |
| `npm run build`        | Production build                                  |
| `npm run lint`         | ESLint                                            |
| `npm run lint:tokens`  | Fails on literal colors, fonts or sizes in `app/` |
| `npm run tokens:check` | Fails if the generated files are out of date      |
| `npm run tokens:build` | Regenerates the generated token files             |
| `npm run typecheck`    | Type checking                                     |
| `npm test`             | Tests with Vitest                                 |
| `npm run test:cov`     | Tests with a coverage report in `coverage/`       |
| `npm run format`       | Formats with Prettier                             |

The `tokens:*` and `lint:tokens` scripts depend on the design system package (`../design-system`), which lives outside this folder.

## Structure

```
app/
  assets/css/     main.css, tokens.css (GENERATED) and effects.css (glass and gradients)
  components/
    ui/           shadcn-vue base components, adapted to the design system, and the project's own
                  (FormField, PasswordInput, PasswordStrength, AvatarPicker, Sonner)
    auth/         AuthBrandPanel and AuthHeading (login and sign-up)
    landing/      home page sections, with their own header and footer
    layout/       PageShell, AppSidebar, AppDock, BrandMark, SignOutButton, ThemeToggle
    profile/      profile screen: UserAvatar, cards, profile editing and password change
    rides/        ride offer form, published rides, history and receipts
    ratings/      pending ratings and rating forms
    wallet/       driver wallet sign-up, progress and details
    metrics/      summary indicators and recent rides
    home/         Home page cards
    feedback/     loading, error and notice states
    design-system/  blocks of the guide page
  composables/    useApi, useAuth, useCopy, useSidebar, useUserMetrics
  middleware/     auth.global (private route lock)
  plugins/        api (per-request HTTP client)
  layouts/        default (sidebar and dock), auth (brand panel and form) and landing (home page)
  lib/            api-client (axios), one <resource>-api file per API resource, form helpers
                  (login-form, sign-up-form, profile-form, password-form, ride-form, wallet-form),
                  auth-redirect, cookie-jar, navigation, user-display, phone, cpf, money (formatCents),
                  universities, landing, design-tokens (GENERATED) and utils (cn)
  pages/          one route per file
server/api/       API proxy ([...path].ts)
shared/           code used by both the site and the server (api-proxy)
```

## How to add a screen

1. Create the file in `app/pages/` (for example `app/pages/carteira.vue` becomes `/carteira`).
2. Wrap the content in `<PageShell title="..." description="...">`.
3. Use only token classes (`bg-card`, `text-muted-foreground`, `rounded-3xl`, `h-control-lg`). `npm run lint:tokens` rejects the rest.
4. To call the backend, create or use a service in `app/lib/<resource>-api.ts` that receives the client from `useApi()`. Never `fetch` or `axios` directly in the page: the client (axios) already has a timeout, cookies, retry on GET and a typed error (`ApiError`). Success confirmations use `toast` from `vue-sonner`.
5. If it is a menu item, add it to `app/lib/navigation.ts`.

## Deploy

The site is published to production on Vercel by a GitHub release, never by a commit.

## Design system

The values live in `../design-system/tokens.json`. The `/design-system` page shows all of them, in both themes, with a button to copy the class. When creating a new radius, shadow or height token, add its name to `app/lib/utils.ts` (`cn()` needs to know it).

## Common problems

- **"Missing from your .env"**: the `.env` is out of date. Compare it with `.env.example` or ask the team for the updated file.
- **Dark theme does not change**: the theme is the `.dark` class on `<html>`, controlled by `@nuxtjs/color-mode`. Check the `unicarona-theme` key in the browser's local storage.
- **`lint` fails with a missing configuration file**: run `npm ci` again, the `postinstall` generates the Nuxt configuration.
- **Server card shows Indisponível**: the backend is not up at the URL in `.env`. Use `NUXT_PUBLIC_USE_MOCK=true` to see the online state without the backend.
