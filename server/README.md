# UniCarona API

UniCarona API, built with [NestJS](https://nestjs.com) as a modular monolith, following
Section 5.2 of the [architecture documentation](../docs/05-modeling.md) (in Portuguese).

## Requirements

- Node.js 24 (version pinned in `.node-version` and in `engines`)
- npm 10 or later

## Getting started

```bash
npm install
cp .env.example .env
npm run start:dev
```

The API starts at `http://localhost:8000/api`. To check that it is up:

```bash
curl http://localhost:8000/api/health
```

## Scripts

| Command                    | What it does                                                                                                                                                               |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run start:dev`        | Starts the API in watch mode                                                                                                                                               |
| `npm run start:prod`       | Runs the build generated in `dist/`                                                                                                                                        |
| `npm run build`            | Compiles the TypeScript                                                                                                                                                    |
| `npm test`                 | Unit tests (Vitest)                                                                                                                                                        |
| `npm run test:cov`         | Tests with a coverage report in `coverage/`                                                                                                                                |
| `npm run test:e2e`         | HTTP integration tests (require a reachable database)                                                                                                                      |
| `npm run test:load`        | Search load test with k6, 20 users (RNF003), in-memory database                                                                                                            |
| `npm run measure:fixtures` | Creates (`create <file>`) or deletes (`clean`) measurement accounts and rides                                                                                              |
| `npm run measure:location` | Measures location delivery through Realtime (RNF005). Without `DRIVER_TOKEN` it only listens to the channel as a passenger, to measure with the real app sending positions |
| `npm run typecheck`        | Checks types, including in tests                                                                                                                                           |
| `npm run lint`             | Static analysis (oxlint)                                                                                                                                                   |
| `npm run format`           | Formatting (Prettier)                                                                                                                                                      |
| `npm run db:generate`      | Generates a migration from the schema                                                                                                                                      |
| `npm run db:migrate`       | Applies pending migrations to the database                                                                                                                                 |
| `npm run db:studio`        | Opens Drizzle Studio to inspect the data                                                                                                                                   |

> `npm run build` uses `tsconfig.build.json`, which **excludes** the `test` folder.
> That is why type errors in tests only show up in `npm run typecheck`.

## Environment variables

Variables are validated at startup by a Zod schema (`src/config/env.schema.ts`). If any
of them is missing or invalid, the application **does not start** and reports exactly
what the problem is. This avoids discovering a configuration error only in production.

`.env.example` lists every expected variable and is versioned. The `.env` file with the
real values is **never** committed.

### Firebase Cloud Messaging

Push notifications are sent through FCM, authenticated with a _service account_.

1. Firebase console → ⚙ **Project settings** → **Service accounts** → **Generate new private key**
2. Convert the downloaded `.json` to base64:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\to\file.json"))
```

On macOS (the output goes straight to the clipboard, on a single line):

```bash
base64 -i ~/Downloads/file.json | tr -d '\n' | pbcopy
```

3. Paste the result into `FIREBASE_SERVICE_ACCOUNT_BASE64` in `.env`, on a single line

Base64 avoids the problem of the private key, which contains line breaks and tends to get
corrupted when pasted into deploy dashboards.

To check whether Google accepts the credential:

```bash
npm run firebase:check
```

The command exchanges the service account for an access token: if it succeeds, the
credential is valid, with no need for a device token.

### Supabase Storage (profile photos)

Profile photos live in the public `avatars` bucket of Supabase Storage. The bucket is
created by the `0001_create_avatars_bucket` migration (it only accepts WebP up to 1 MB,
which is the format the API writes). The API uploads files with the `service_role` key:

| Variable                    | Where to find it                                                |
| --------------------------- | --------------------------------------------------------------- |
| `SUPABASE_URL`              | Supabase → **Project Settings** → **Data API** → Project URL    |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → **Project Settings** → **API Keys** → `service_role` |
| `SUPABASE_STORAGE_BUCKET`   | Optional. Defaults to `avatars`                                 |

The `service_role` key bypasses every Supabase access rule: it only exists in the API's
`.env` and in the Render dashboard, never in the web or mobile apps.

### Asaas (driver wallet)

The driver's payout wallet is an Asaas subaccount. The project uses **the sandbox only**,
never production. The key is secret and lives only in the API's `.env` and in the Render
dashboard.

1. Create the test account at [sandbox.asaas.com](https://sandbox.asaas.com) (it is
   separate from the real account, accepts fictitious data and charges nothing).
2. Inside it, open **Integrações**, then **Chaves de API**, and generate a key.
3. Paste it into `ASAAS_API_KEY` in `.env`. The sandbox key starts with `$aact_hmlg_`.

| Variable                    | What it does                                                             |
| --------------------------- | ------------------------------------------------------------------------ |
| `ASAAS_API_KEY`             | Sandbox key. Empty: the API starts, but creating a wallet returns 503    |
| `ASAAS_API_URL`             | Defaults to `https://api-sandbox.asaas.com/v3`                           |
| `WALLET_ONBOARDING_SECONDS` | Duration of the simulated onboarding wait. Default 45, between 5 and 300 |
| `ASAAS_WEBHOOK_TOKEN`       | Payment webhook token (at least 16 characters)                           |
| `ASAAS_PIX_FEE_CENTS`       | PIX fee charged by Asaas, in cents (default 99). Caps the transfer       |

The sandbox creates at most 20 subaccounts per day, and their messages (such as the
activation email) go to the main account's email, not to the driver's.

### LocationIQ (address suggestions)

Address suggestions for ride origins and destinations come from LocationIQ, on the free
plan. The key is secret and lives only in the API's `.env` and in the Render dashboard;
web and mobile call the API, never LocationIQ.

1. Create the account at [locationiq.com](https://locationiq.com) (Free plan, no card).
   The email you receive is just a welcome message, there is no confirmation.
2. In the dashboard ([my.locationiq.com](https://my.locationiq.com)), open **Access
   Tokens** and copy the token, which starts with `pk.`.
3. Paste it into `LOCATIONIQ_API_KEY` in `.env`. Empty, the API starts, but address search
   returns 503. The "Sandbox" on the LocationIQ website is just a page to try searches in
   the browser, not a separate environment: the key is the same.

The free plan allows 2 searches per second and 5,000 per day.

### CloudAMQP (messaging)

The payments, notifications and rides queues live on a RabbitMQ managed by CloudAMQP, on
the free plan. The URL is secret and lives only in the API's `.env` and in the Render
dashboard.

1. Create the account at [cloudamqp.com](https://www.cloudamqp.com) (you can sign in with
   GitHub).
2. **Create New Instance**, plan **Little Lemur (Free)**, any nearby region.
3. Open the instance and copy the **AMQP URL** field (`amqps://user:password@host/vhost`).
4. Paste it into `AMQP_URL` in `.env`. Empty, the API starts and warns in the log, but
   every action that publishes an event returns 503.

The **RabbitMQ Manager** button in the instance dashboard shows the exchange, the queues
and the stuck messages, which is useful for debugging.

### JWT secret

`JWT_SECRET` signs the access tokens. It needs at least 32 characters, must be different
in every environment (each developer, Render) and never goes to a chat group or to Git.
Generate it with:

```bash
openssl rand -base64 48
```

Changing the secret invalidates every access token in use; the apps renew on their own
through the refresh token.

### Website proxy secret

`WEB_PROXY_SECRET` is optional and stays empty in development. In production, generate a
value with the same command as above and register the same value on Render
(`WEB_PROXY_SECRET`) and on Vercel (`NUXT_WEB_PROXY_SECRET`). With it, the API accepts the
visitor IP that the website proxy forwards (see "Web and the website proxy" under
Authentication).

### Credentials

Keys for external services (Supabase, Firebase, Asaas, LocationIQ, CloudAMQP) are shared
across the team through the project's password manager, never through commits, issues or
messages. The Firebase service account file is provided as an environment variable (JSON
in base64), not as a file in the repository.

## Database

Postgres on Supabase, accessed through [Drizzle ORM](https://orm.drizzle.team) with the
`postgres.js` driver.

The connection string must be the **Session pooler** one (port 5432), not the _Direct
connection_: the latter only answers over IPv6, which Render does not guarantee.

The schema lives in `src/database/schema.ts`, which re-exports the tables defined by each
domain module. Migrations are **versioned**: `db:generate` creates the `.sql` files in
`drizzle/`, which go into the repository, and `db:migrate` applies them. Nobody changes a
table through the Supabase dashboard: what counts is what is versioned.

After a `git pull` that brings new migrations, run `npm run db:migrate`. The current
migrations create:

| Migration                      | What it does                                                                     |
| ------------------------------ | -------------------------------------------------------------------------------- |
| `0000_create_users`            | `users` table, with RLS enabled                                                  |
| `0001_create_avatars_bucket`   | `avatars` bucket in Supabase Storage                                             |
| `0002_create_sessions`         | `sessions` table (login sessions), with RLS enabled                              |
| `0003_add_offers_rides_column` | `users.offers_rides` column and phones stored without `+55` (`31999999999`)      |
| `0004_create_user_devices`     | `user_devices` table (FCM tokens), with RLS enabled                              |
| `0005_create_wallets`          | `wallets` table (driver payout wallet), with RLS enabled                         |
| `0010_add_user_cpf`            | `users.cpf` column (unique, empty on old accounts until the profile is edited)   |
| `0006_create_rides`            | PostGIS extension in the `extensions` schema and `rides` table, with RLS enabled |
| `0014_create_ratings`          | `ratings` table (ratings between driver and passenger), with RLS enabled         |
| `0015_add_ride_reminders`      | Reminder type and per-device delivery progress on the existing outbox            |

Ride origins and destinations are stored in PostGIS `geography(Point,4326)` columns, with
a GiST index, for proximity search. In tests, PGlite loads PostGIS through the
`@electric-sql/pglite-postgis` package, which needs the same version as
`@electric-sql/pglite`.

Every new table needs `.enableRLS()` in the schema. Supabase exposes the `public` schema
through the Data API with the public (`anon`) key; with RLS enabled and no policies, that
access is blocked. The API connects directly to Postgres as the table owner and is not
affected.

## Messaging (queues and worker)

Operations that do not need an immediate response become events on RabbitMQ and are
processed by the events worker, which runs inside the API process itself (the free Render
plan has no separate worker). The `src/messaging` module is global: any module injects
`MessageBroker` to publish and `EventsWorker` to handle.

| Queue                     | Routing key            | Purpose                      |
| ------------------------- | ---------------------- | ---------------------------- |
| `unicarona.payments`      | `payments.<type>`      | Payments and refunds         |
| `unicarona.notifications` | `notifications.<type>` | Sending push notifications   |
| `unicarona.rides`         | `rides.<type>`         | Ride seats and cancellations |

Today the `unicarona.rides` queue receives the `rides.no_show` event (see "Automatic
cancellation for driver no-show").

All of them are bound to the `unicarona.events` `topic` exchange. The exchange and queues
are durable and messages are persistent: an event published while the API sleeps or
restarts waits in the queue and is consumed when it comes back.

A module publishes with `broker.publish(queue, type, payload)` and registers who handles
the event with `worker.register(queue, type, handler)`, in `onModuleInit`. The worker
delivers each event to the registered handler, which applies the result in its own module:

```ts
@Injectable()
export class SeatsService implements OnModuleInit {
    constructor(
        private readonly broker: MessageBroker,
        private readonly worker: EventsWorker
    ) {}

    onModuleInit(): void {
        this.worker.register<{ rideId: string }>('rides', 'seat.released', ({ payload }) =>
            this.releaseSeat(payload.rideId)
        );
    }

    requestRelease(rideId: string) {
        return this.broker.publish('rides', 'seat.released', { rideId });
    }
}
```

Worker rules:

- A handler that finishes without error acknowledges the event (ack).
- A handler that throws receives the event one more time; if it fails again, the event is
  discarded and the error is logged.
- An event with no registered handler is acknowledged and discarded with a log warning.
- `publish` without `AMQP_URL`, or with the broker down, throws `MessagingUnavailableError`,
  which already responds 503 with a message in Portuguese.

### Messaging test

`src/messaging/messaging.integration.spec.ts` publishes an event, waits for the worker to
deliver it to the handler and checks the result. It uses `AMQP_TEST_URL`, never `AMQP_URL`,
so it does not consume real events. In CI, the workflow starts a disposable RabbitMQ.
Locally, without `AMQP_TEST_URL`, this test is skipped; to run it:

```bash
docker run -d --rm --name unicarona-rabbitmq-test -p 5672:5672 rabbitmq:4-alpine
AMQP_TEST_URL=amqp://guest:guest@localhost:5672 npx vitest run src/messaging
```

## Documentation (Swagger)

With the API running, the interactive documentation is available at:

| What                         | Address                               |
| ---------------------------- | ------------------------------------- |
| Swagger page (browser)       | `http://localhost:8000/api/docs`      |
| OpenAPI specification (JSON) | `http://localhost:8000/api/docs/json` |

The page lists every route by section, with the fields, validation rules, examples and all
error responses, and lets you try the routes from the browser. To try a protected route:
call `POST /api/auth/login` with the `X-Client: mobile` header, copy the `accessToken`,
click **Authorize**, paste it into the `bearer` field and confirm. The token stays saved on
the page until you sign out.

Swagger is on in development and off in production, so the API map is not published. The
`SWAGGER_ENABLED` variable (`true` or `false`) changes this in any environment, for example
to turn it on at Render during a presentation.

### How to document a new route

Every new backend route enters Swagger in the same pull request. The documentation text is
in English; examples of error responses keep the real Portuguese message, because that is
what clients receive (the code is also in English):

1. **Controller:** `@ApiTags` with the section (create the section in `swagger.setup.ts`
   if it is new).
2. **Route:** `@ApiOperation` with `summary` (the action, short) and `description`
   (business rules, side effects and what the client should do). Do not cite requirement
   codes (RF, RNF) in Swagger: they stay in the academic documentation.
3. **Body:** a documentation class in `dto/*.docs.ts`, with `@ApiSchema({ name, description })`
   and one `@ApiProperty` per field, with `description` (validation rules), `example` and,
   when applicable, `format`, `minLength`, `maxLength` and `enum`. The fields must match the
   Zod schema; the `openapi.spec.ts` test checks it. Uploads: `@ApiConsumes('multipart/form-data')`.
4. **Responses:** the success one with its type (`@ApiOkResponse`, `@ApiCreatedResponse`,
   `@ApiNoContentResponse`) and every error the route can return, with the real message in
   `example`. Use the decorators in `src/common/swagger/api-docs.decorators.ts`:
   `@ApiValidationError`, `@ApiTooManyAttempts` and `@ApiClientHeader`.
5. **Protected route:** `@ApiAuthenticated()`, which shows the padlock (Bearer and cookie)
   and documents the `401`. A route with `@Public()` does not get this decorator.
   `openapi.spec.ts` fails if either one is missing.

## Routes

| Method   | Route                             | What it does                                              |
| -------- | --------------------------------- | --------------------------------------------------------- |
| `GET`    | `/api/health`                     | API and database availability                             |
| `POST`   | `/api/users`                      | User sign-up (RF001, RF003, RNF004)                       |
| `POST`   | `/api/auth/login`                 | Login with email and password (RF002)                     |
| `POST`   | `/api/auth/refresh`               | Exchanges the refresh token for new tokens                |
| `POST`   | `/api/auth/logout`                | Ends the session (RF004)                                  |
| `GET`    | `/api/users/me`                   | Logged-in user's data                                     |
| `PATCH`  | `/api/users/:id`                  | Updates the user's own data, photo, email and password    |
| `DELETE` | `/api/users/:id`                  | Permanently deletes the user's own account                |
| `GET`    | `/api/wallets/me`                 | Driver wallet and onboarding progress                     |
| `POST`   | `/api/wallets/me`                 | Creates the wallet (Asaas sandbox subaccount)             |
| `GET`    | `/api/wallets/me/details`         | Active wallet details (account, received, to release)     |
| `GET`    | `/api/postal-codes/:code`         | Address of a postal code (ViaCEP), to fill in forms       |
| `GET`    | `/api/places/autocomplete`        | Address suggestions with coordinates (LocationIQ)         |
| `GET`    | `/api/rides/pricing`              | Fixed ride price, fee and passenger total                 |
| `POST`   | `/api/rides`                      | Publishes a ride (RF011)                                  |
| `GET`    | `/api/rides/mine`                 | Active rides of the logged-in driver                      |
| `GET`    | `/api/rides/search`               | Searches rides near a route, on a day (RF014)             |
| `GET`    | `/api/rides/history`              | User's completed rides (RF035, RF036)                     |
| `PATCH`  | `/api/rides/:id`                  | Edits time and seats of an own ride (RF012)               |
| `POST`   | `/api/rides/:id/cancel`           | Cancels an own ride (RF013)                               |
| `POST`   | `/api/rides/:id/start`            | Driver starts the ride (RF030)                            |
| `POST`   | `/api/rides/:id/complete`         | Driver completes the ride (RF031)                         |
| `POST`   | `/api/rides/:id/locations`        | Driver sends the current position (RF032)                 |
| `GET`    | `/api/rides/:id/tracking`         | Path, last position and Realtime channel (RF032)          |
| `GET`    | `/api/payments/ride-requests/:id` | PIX charge of the approved request (QR code and deadline) |
| `POST`   | `/api/payments/webhooks/asaas`    | Asaas webhook (payment received, refunded)                |
| `POST`   | `/api/ride-requests`              | Passenger requests a seat (RF016)                         |
| `GET`    | `/api/ride-requests/mine`         | Requests made by the passenger                            |
| `GET`    | `/api/ride-requests/incoming`     | Requests received by the driver                           |
| `POST`   | `/api/ride-requests/:id/approve`  | Driver approves a request (RF018)                         |
| `POST`   | `/api/ride-requests/:id/reject`   | Driver rejects a request (RF019)                          |
| `POST`   | `/api/ride-requests/:id/cancel`   | Passenger cancels their request (RF020, RF021)            |

RF and RNF are the functional and non-functional requirement IDs from the project
documentation (`docs/`).

Every route requires login, except those marked as public: `GET /api/health`,
`POST /api/users` and `/api/auth/login`, `/api/auth/refresh` and `/api/auth/logout`.

### `POST /api/users`

Receives `multipart/form-data` (or JSON, when there is no photo):

| Field        | Rule                                                                                                                                                           |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`       | First and last name, 5 to 120 characters, letters, spaces, apostrophe and hyphen only                                                                          |
| `email`      | Valid email whose domain ends in `.edu.br` (RF003)                                                                                                             |
| `phone`      | Brazilian mobile phone with a valid area code; accepts any mask and is stored with area code and number only (`31999999999`)                                   |
| `cpf`        | CPF with valid check digits, with or without mask; stored as the 11 digits only and unique (`409` if it already exists). Required by Asaas to generate the PIX |
| `university` | University name, 2 to 120 characters                                                                                                                           |
| `password`   | 8 to 72 bytes, with at least one letter, one number and one special character                                                                                  |
| `avatar`     | Optional. JPG, PNG or WebP file up to 5 MB                                                                                                                     |

The password is stored with bcrypt (cost 12). The photo is validated by content (not by
extension), cropped to 512 x 512, converted to WebP and stored without metadata (EXIF,
location). Responses: `201` with the created user (without the password), `400` with the
list of invalid fields in `errors`, `409` for an email already registered and `413` for a
photo above 5 MB.

### `PATCH /api/users/:id`

The `id` in the URL must be the logged-in user's (the same `id` as `GET /api/users/me`):
`401` without login, `403` for another person's id (or a nonexistent one) and `400` if the
id is not a UUID. The check is a guard (`OwnAccountGuard`) that runs before reading the
body and the photo, so an attempt against another account is refused without processing
anything.

Partial update: every field is optional, but whatever is sent goes through the same rules
as sign-up. Accepts `multipart/form-data` (to change the photo) or JSON.

| Field             | Rule                                                                           |
| ----------------- | ------------------------------------------------------------------------------ |
| `name`            | Same as sign-up                                                                |
| `email`           | Same as sign-up (`.edu.br`, unique). It becomes the login email                |
| `password`        | Same as sign-up and different from the current one. Requires `currentPassword` |
| `currentPassword` | Current password. Required only to change `password`                           |
| `phone`           | Same as sign-up (stored as `31999999999`)                                      |
| `university`      | Same as sign-up                                                                |
| `avatar`          | New photo, same as sign-up. The previous one is deleted from Storage           |
| `removeAvatar`    | `true` removes the current photo. It cannot be sent together with `avatar`     |
| `offersRides`     | `true` for driver mode; `false` for passenger mode                             |

Changing the password requires the current password in `currentPassword`. A missing or
wrong current password responds `400` on the `currentPassword` field (and not `401`, so the
app does not confuse it with an expired session). When the password changes, the session in
use stays active and every other session of the account is ended. The email changes only
with the token, and an email that already belongs to another account responds `409`. The
route accepts up to 10 updates per minute per user. With no field at all, the response is
`400`. The new photo goes to a new path (`users/{id}/{uuid}.webp`), so the browser and the
CDN never show the old photo from cache.

### `DELETE /api/users/:id`

Same ownership rule as `PATCH`: the `id` must be the logged-in user's (`401` without login,
`403` for another account, `400` for an invalid id), checked by `OwnAccountGuard`.

Hard delete (RF005): removes the user, all sessions (cascaded in the database) and the photo
in Storage, and clears the login cookies. Responds `204`. The email becomes free for a new
sign-up. Every new table that references `users` must define what happens on deletion
(`onDelete: 'cascade'` for the user's own data).

## Postal code lookup

`GET /api/postal-codes/:code` returns the street, neighborhood, city and state of a postal
code (CEP), with or without a hyphen, so forms can fill in the address automatically. The
lookup uses [ViaCEP](https://viacep.com.br), which is free and keyless, and runs on the
server so clients never talk to an external service. An invalid postal code responds `400`,
one that does not exist responds `404` and a ViaCEP failure responds `502` (the client lets
the person fill in the address manually). General city postal codes come back with empty
street and neighborhood.

## Address suggestions

`GET /api/places/autocomplete?q=` returns up to 5 address suggestions restricted to Greater
Belo Horizonte (BH, Contagem, Betim, Nova Lima, Sabará and surroundings), each with `label`
(short name), `description` (street, neighborhood and city), `latitude` and `longitude`.
This is how web and mobile fill in the ride's origin and destination: the person picks a
suggestion and the app sends its `label` and coordinates when publishing. LocationIQ
sometimes returns the same place several times (different map points with the same name);
the API asks for 10 results, drops those with the same `label` within 300 m of each other
and returns the first 5.

- The text must have 3 to 120 characters (`400` otherwise). With no result, the list is
  empty.
- Identical searches (ignoring case and extra spaces) come from a 24-hour in-memory cache
  with up to 500 searches, to respect the free plan limit. Clients should also wait for the
  person to stop typing before calling.
- Without `LOCATIONIQ_API_KEY` it responds `503`; a failure, an exceeded limit or a key
  rejected by LocationIQ respond `502` (and are not cached).

## Driver wallet

A user in driver mode needs a wallet to publish rides (RF010). It is an Asaas subaccount,
opened by `POST /api/wallets/me`.

- **What the app sends:** birth date (18 or older), postal code, address, number, complement
  (optional) and neighborhood. Name, email, phone and CPF come from the profile. An old
  account without a CPF in the profile receives `412` and must fill it in before creating
  the wallet.
- **Documents do not go through the API.** Identity photos require anti-fraud verification,
  so the driver sends them on the Asaas website, after activating access through the email
  Asaas sends them. The API neither stores nor receives any document.
- **Simulated onboarding.** The sandbox approves the subaccount immediately and sends the
  activation email to the main account. To show what production would look like,
  `GET /api/wallets/me` computes the progress from the creation date and
  `WALLET_ONBOARDING_SECONDS`: during that time `status` is `in_progress` (and `steps` shows
  the current step), then it becomes `active`. There is no background task, so web and
  mobile see the same progress.
- **Listing lock.** `@RequireActiveWallet()` (in `src/wallets/active-wallet.guard.ts`)
  responds 403 to anyone without an `active` wallet. The publish ride route
  (`POST /api/rides`) uses the guard.
- **Wallet details.** `GET /api/wallets/me/details` (only with an active wallet) returns the
  holder, the branch and account on Asaas and how much the platform has already transferred,
  in cents: `receivedCents` (`DONE` transfers) and `toReleaseCents` (`AWAITING_CREDIT`,
  payment already confirmed and credit on its way). A `PENDING` transfer is not counted,
  because it exists as soon as the QR code is generated, before anyone pays. The data comes
  from the platform key (`GET /accounts/:id` and the list of paid splits, filtered by the
  driver's wallet, up to 20 pages). In this subaccount model the API does not receive the
  subaccount key, so it **cannot read the current balance or the statement**: the driver
  sees that and withdraws on the Asaas website (`panelUrl`).
- **Account deletion.** Deleting the account (`DELETE /api/users/:id`) deletes the wallet
  too, because the `wallets` foreign key is `ON DELETE CASCADE` (tested through the route).
  The Asaas subaccount is not deleted, since the API does not store its key; in the sandbox
  this costs nothing, but Asaas may refuse a new sign-up with the same email or CPF.
- **What is stored:** the form data and the subaccount identifiers (`asaasAccountId`,
  `asaasWalletId`). The subaccount API key is not stored.

## Rides (`/api/rides`)

The price is fixed and the same for every ride: `RIDE_FARE_CENTS` (average bus fare in Belo
Horizonte) plus `RIDE_FEE_CENTS` (transaction fee), in `src/rides/ride-pricing.ts`. When the
fare changes, change the constant: each ride stores the price in force when it is published,
so rides already published do not change. The client never sends a price.

| Field          | Rule                                                                         |
| -------------- | ---------------------------------------------------------------------------- |
| `origin`       | `{ label, latitude, longitude }` of the chosen address suggestion            |
| `destination`  | Same as `origin`                                                             |
| `departureAt`  | ISO 8601 with time zone, at least 30 minutes in the future                   |
| `seats`        | Integer from 1 to 4                                                          |
| `vehicleModel` | 2 to 60 characters                                                           |
| `vehiclePlate` | Mercosul (`ABC1D23`) or old (`ABC1234`), stored without hyphen and uppercase |

Publishing requires driver mode and an active wallet (`403` in both cases). Editing accepts
only `departureAt` and `seats`, and does not allow reducing the seats below the pending or
approved requests. Editing and cancelling only apply to own rides that have not started yet:
another driver's ride responds `404`, and a cancelled, started or completed ride responds
`409`. Cancelling does not delete the listing: it changes the status to `cancelled` and also
cancels the pending and approved requests. Passengers who already paid are refunded and
still-open charges are cancelled (see "PIX payment and refund").

### Starting and completing the ride

`POST /api/rides/:id/start` is valid at any time before `departureAt` and up to 15 minutes
after it (`START_TOLERANCE_MINUTES` in `src/rides/start-deadline.ts`). After that period
without a start, the ride is automatically cancelled (see below). The ride goes from
`published` to `in_progress` and stores `startedAt`; requests still pending are rejected,
because there is no way to approve them anymore. After the start the ride can no longer be
edited or cancelled, and the passenger cannot cancel the request either.

`POST /api/rides/:id/complete` is only valid for `in_progress`: the ride becomes
`completed` and stores `completedAt`, which enables ratings, history and metrics. It leaves
`GET /api/rides/mine`, which only lists active rides.

In both cases, each approved passenger receives a notification (`ride_started` and
`ride_completed` in the outbox), written in the same transaction as the status change.
Another driver's ride responds `404`; outside the window, cancelled or in the wrong status,
`409`.

### Automatic cancellation for driver no-show

If the driver does not start the ride within 15 minutes after `departureAt`, the API cancels
the ride on its own, refunds those who paid and notifies the passengers:

1. **Scheduler.** `RidesScheduler` runs every 30 seconds and looks for `published` rides
   whose departure was more than 15 minutes ago (`RidesRepository.listNoShow`, with the
   `rides_status_departure_at_index` index). For each one it publishes the `rides.no_show`
   event with `{ rideId }` on the `unicarona.rides` queue.
2. **Consumer.** `RidesConsumer` receives the event and calls `RidesService.cancelForNoShow`.
   In a single transaction, the ride becomes `cancelled_no_show` (with `cancelledAt`), the
   pending and approved requests become `cancelled` and each of those passengers gets the
   `ride_cancelled_no_show` notification in the outbox ("Carona cancelada: o motorista não
   apareceu").
3. **Refund.** Next, `PaymentsService.refundForRide` refunds the confirmed payments and
   cancels the PIX charges still open, through the `unicarona.payments` queue (see "PIX
   payment and refund").

As with payments, the database is the source of truth: the transaction only cancels a ride
that is still `published` and past the deadline, so a repeated event neither notifies nor
refunds twice, and a ride started in the last second is never cancelled. If the event
arrives again with the ride already cancelled, the refund is checked once more, which
completes an interrupted refund. The scheduler also republishes the event for
`cancelled_no_show` rides that still have a `paid` or `pending` payment
(`RidesRepository.listUnsettledNoShow`), so a refund that failed after the cancellation is
not forgotten. With the broker down the event does not go out, and the scheduler tries again
in the next cycle. After the cancellation, starting, editing or cancelling the ride respond
`409`, it leaves `GET /api/rides/mine` and sending location is refused.

### Live tracking

The driver sends the GPS position to `POST /api/rides/:id/locations` (at most every 5
seconds, to meet the 10 seconds of RNF005). It is valid from 10 minutes before departure
until the end of the ride, or up to 15 minutes after departure if the ride is not started
(`isSharingLocation` in `src/tracking/tracking-window.ts`); outside that, `409`. Each
position is stored in `ride_locations`, which keeps the path, and is relayed immediately
through Supabase Realtime.

Only the API writes to Realtime: it calls the broadcast endpoint
(`/realtime/v1/api/broadcast`) with the `SUPABASE_SERVICE_ROLE_KEY`, on the channel
`ride-tracking:<trackingToken>`, event `location`. The `trackingToken` is a random UUID per
ride that does not appear in any other response: only `GET /api/rides/:id/tracking`
delivers it, and only to the driver and approved passengers (for everyone else the ride
responds `404`). That way the app never publishes to Supabase and does not need a Supabase
login; whoever does not know the channel name cannot listen to it. If the broadcast fails,
the position is still stored and the failure only goes to the log: whoever opens the screen
again receives the full path through the `GET`.

To listen to the channel, the passenger's app needs the Supabase URL and the public
(publishable) key. They come in the `realtime` field of the `GET`, read from `SUPABASE_URL`
and `SUPABASE_PUBLISHABLE_KEY`; this way the APK does not depend on a new variable. Without
the key, `realtime` is `null` and the app queries the `GET` every 5 seconds, which still
meets RNF005.

The `GET` also returns `plannedRoute`: the driving path from the driver's position to the
next stop (`target`: `pickup` before starting, `destination` while the ride is in progress;
with no position yet, from pickup to destination), with distance and time. It comes from
the LocationIQ routing endpoint (`src/tracking/route-planner.ts` and `next-leg.ts`, the same
`LOCATIONIQ_API_KEY` as the address suggestions, included in the free plan). The route is
kept in memory per ride and only recomputed when the driver moves more than 150 meters or
the stop changes, so repeated screen queries do not spend the quota. With the ride ended,
without a key or with the service down, `plannedRoute` is `null`. While the driver heads to
the pickup, the `GET` also returns `rideRoute`, from pickup to destination (computed once
per ride), so the map can show the full trip; in other cases it is `null`. For the
passenger's card, the `GET` also returns the driver (`driver`: name and photo), the car
(`vehicle`) and `tripDistanceMeters`, the pickup-to-destination distance used in the
progress bar.

### Searching rides

`GET /api/rides/search` is the passenger's search. The app sends the coordinates of the
origin and destination the person chose among the address suggestions, plus the trip day:

```http
GET /api/rides/search?originLatitude=-19.9372&originLongitude=-43.9879&destinationLatitude=-19.9227&destinationLongitude=-43.9925&date=2026-10-21
```

| Parameter              | Rule                                                          |
| ---------------------- | ------------------------------------------------------------- |
| `originLatitude`       | Latitude of the chosen origin, from -90 to 90                 |
| `originLongitude`      | Longitude of the chosen origin, from -180 to 180              |
| `destinationLatitude`  | Latitude of the chosen destination, from -90 to 90            |
| `destinationLongitude` | Longitude of the chosen destination, from -180 to 180         |
| `date`                 | Day in the format `YYYY-MM-DD`, from today onwards (Brasília) |

All five are required. A missing or invalid parameter responds `400` with the `errors`
list, one item per field and a single message for each.

**Which rides appear.** A ride is in the result when it meets all of these conditions:

- Its origin is within 1 km of the searched origin **and** its destination is within 1 km of
  the searched destination (RN001). Both ends need to be close, so the ride serves the whole
  trip.
- It departs in more than 30 minutes (RN002). Closer than that it can no longer be
  requested, so it disappears from the search. It is the same constant that publishing uses
  (`MIN_DEPARTURE_LEAD_MINUTES`).
- It is still awaiting start (`published`): cancelled, started or completed rides are left
  out.
- It departs on the chosen day, counted in Brasília time (`America/Sao_Paulo`). A ride at
  23:30 stays on the right day, even if it is already the next day in UTC.
- It does not belong to the user, and the driver's account is active.
- It still has a seat that is not reserved by a pending or approved request. The `seats`
  field of the response is that remaining quantity, not the total offered by the driver.

**Order.** From the ride whose destination is closest to the searched destination to the
furthest (RN003). On a tie, the one departing first comes first. The result has at most 50
rides (`MAX_SEARCH_RESULTS`). With no result, the list is empty (`200` with `[]`).

**Response.** Each item has the same fields as a published ride (`id`, `origin`,
`destination`, `departureAt`, `seats`, `vehicle`, `price` and `status`), plus:

| Field                       | Content                                                                      |
| --------------------------- | ---------------------------------------------------------------------------- |
| `driver`                    | The driver's `id`, `name`, `university` and `avatarUrl`                      |
| `originDistanceMeters`      | Distance, in meters, from the ride's origin to the searched origin           |
| `destinationDistanceMeters` | Distance, in meters, from the ride's destination to the searched destination |
| `myRequestStatus`           | `pending` or `approved` if the user already requested this ride, or `null`   |

The driver comes with public data only: email and phone never appear in the search. The
driver's average rating and number of rides are not part of the response yet: ratings are
already stored (see "Ratings") and completed rides appear in the history (see "Ride
history"), but these aggregated numbers are left for the metrics dashboard.

**How the distance is computed.** Everything happens in Postgres, with PostGIS, over the
origin and destination `geography(Point,4326)` columns (`RidesRepository.search`):

- `ST_DWithin(column, point, 1000)` filters the 1 km radius. It uses the GiST indexes
  `rides_origin_location_index` and `rides_destination_location_index`, so the database does
  not scan the whole table (check with `EXPLAIN`: the plan shows `Index Scan`).
- `ST_Distance(column, point)` gives the distance in meters over the Earth's ellipsoid, used
  for sorting and for the `*DistanceMeters` fields.
- The day becomes a UTC interval in the database itself
  (`'2026-10-21'::date::timestamp AT TIME ZONE 'America/Sao_Paulo'`), with no time zone
  arithmetic in the code.

Radius, limit and time zone live in `src/rides/dto/ride-search.dto.ts`
(`SEARCH_RADIUS_METERS`, `MAX_SEARCH_RESULTS` and `RIDE_TIME_ZONE`). The integration tests
run the search on PGlite with real PostGIS, covering the radius (900 m is in, 1.2 km is
out), the order, the 30-minute cutoff, the day in Brasília time and the rides that must not
appear.

### Ride history

`GET /api/rides/history` lists the rides the logged-in user has already taken part in, in
both roles: those offered as a driver (RF036) and those taken as a passenger (RF035). The
route takes no parameters; each user sees only their own history.

**Which rides appear.** Only `completed` rides in which the user was:

- the driver; or
- a passenger with an `approved` request. When the driver completes the ride, the approved
  request stays `approved`.

Left out:

- rides cancelled by the driver (`cancelled`) or due to their no-show (`cancelled_no_show`);
- rides still awaiting start or in progress;
- rides the passenger requested but whose request was rejected, cancelled or expired.

**Order.** From the most recent completed ride to the oldest (`completedAt`). The result
has at most 200 rides (`MAX_HISTORY_RESULTS` in `src/rides/dto/ride-history-response.dto.ts`).
With no completed rides, the list is empty (`200` with `[]`).

**Response.** Each item has the fields of a published ride (`id`, `origin`, `destination`,
`departureAt`, `seats`, `vehicle`, `price`, `status`, `startedAt` and `completedAt`), plus:

| Field                | Content                                                                 |
| -------------------- | ----------------------------------------------------------------------- |
| `role`               | `driver` if the user offered the ride, `passenger` if they took a seat  |
| `driver`             | The driver's `id`, `name` and `avatarUrl`                               |
| `passengers`         | Approved passengers (`id`, `name`, `avatarUrl`), in request order       |
| `earnedCents`        | How much the driver received, in cents; `null` when `role` is passenger |
| `myRatings`          | Ratings the user sent on the ride (`rateeId`, `score`, `comment`)       |
| `receivedRatings`    | Ratings the user received (`score`, `comment`), without who sent them   |
| `pendingRatingCount` | How many people on the ride the user can still rate                     |

The data varies with the user's role:

- **Passenger.** `passengers` is empty, so it does not expose who else was on the ride. The
  amount paid is the `price` stored on the ride: `fareCents`, `feeCents` and `totalCents`,
  the same values as the receipt.
- **Driver.** `earnedCents` sums their share (`driverShareCents`) of the `paid` payments of
  approved passengers. It is the amount that actually reached the wallet: it already excludes
  the PIX fee and ignores charges that were not paid.

**Ratings.** Rating does not remove the ride from the history: it stays in the list and
starts carrying the scores (see "Ratings").

- `myRatings` carries what the user sent: the score to the driver, when they were a
  passenger, or the score of each passenger, when they were the driver. The `rateeId` points
  to `driver` or to an item of `passengers`, so the app can show the name.
- `receivedRatings` carries only the score, the comment and the date of what the user
  received, never who sent it.
- `pendingRatingCount` counts who is still left to rate: the driver, for the passenger, or
  the approved passengers still without a score, for the driver. The app uses this number to
  offer "Rate" straight from the history.

The profile's average rating is not computed here: it belongs to the metrics dashboard.

**How the query works.** `RidesRepository.listHistory` resolves everything in a single
query:

- It joins the rides with the driver (`users`) and with the user's own approved request
  (`ride_requests`, through a `LEFT JOIN`).
- A ride is included when the user is the driver or when that request exists. The unique
  index of active requests guarantees at most one approved request per passenger and ride,
  so the ride never repeats.
- The passengers come from a subquery with `json_agg`. The received amount comes from
  another one, with `sum` over `payments`.
- Both subqueries only run for rides where the user is the driver.
- The ratings come from a second query (`RidesRepository.listHistoryRatings`), made once for
  all rides in the list: only the scores of which the user is the author (`rater_id`) or the
  target (`ratee_id`), never those exchanged between other participants.

The tests cover the query in two layers:

- `src/rides/rides-history.integration.spec.ts` tests the query on PGlite: both roles, the
  order, the statuses that are left out, the passenger list, the received amount, passenger
  privacy, isolation between users, the limit and each user's ratings.
- `src/rides/rides.integration.spec.ts` tests the route with a ride started and completed
  through the `start` and `complete` routes themselves, including after being rated by both
  sides.

## Personal metrics

`GET /api/metrics/me` requires authentication and returns both roles of the user
themselves. It takes no identifier of another person and does not depend on the active
perspective (`offersRides`).

| Object      | Fields                                                                                                                |
| ----------- | --------------------------------------------------------------------------------------------------------------------- |
| `driver`    | `completedRides`, `passengersTransported`, `averageRating`, `ratingCount`, `totalEarnedCents`, `monthlyEarningsCents` |
| `passenger` | `completedRides`, `averageRating`, `ratingCount`, `totalSpentCents`                                                   |
| `month`     | `startAt`, `endAt` (ISO instants in UTC), `timeZone` (`America/Sao_Paulo`)                                            |

The query uses a single snapshot of the local database, with no calls to Asaas and without
the pagination limits of the history lists. Each `completed` trip counts once for the
driver, even without passengers; passengers transported are the approved participations in
those trips. For a passenger, only their approved participations in completed rides count.
The average considers each rating received in the corresponding role, rounded to two
decimals. Without scores, `averageRating` is `null`; counts and amounts start at zero.

Amounts are integers in cents and include only local `paid` payments linked to approved
requests on completed rides. The driver sums `driverShareCents`, already net of fees, and
the passenger sums `amountCents`, the total actually paid. Pending, expired, cancelled,
refunding or refunded payments are not included. Monthly earnings use the same financial
base and the completion date, with the departure time as a reference for old records
without `completedAt`. The month starts at midnight in São Paulo and ends, exclusive, at
midnight on the first day of the next month.

The tests in `src/metrics/metrics.integration.spec.ts` check isolation, roles, local
amounts, multiple passengers and ratings without multiplying sums, more than 200 trips,
values above int32 and month and year boundaries.

## Boarding reminder

`RideRemindersScheduler` checks the database every 5 seconds and publishes `ride_reminder`
on the logical `notifications` queue (`unicarona.notifications` on RabbitMQ). The payload is
`{ "eventId": "outbox uuid" }`. `RideRemindersConsumer` registers the handler before the
worker bootstrap; only this consumer sends the reminder through FCM. The legacy polling of
`PushNotificationsService` explicitly excludes this type.

When the departure enters the 10-minute window, the scheduler creates the record in the
existing `notification_outbox`. The unique index per request and type identifies a single
reminder. Publishing happens after persistence; queue unavailability, a restart or a lost
message leave the record pending for a new publication.

Before sending, the consumer locks the ride, the request and the event, in that order, and
re-reads the state. The request must still be approved and the ride published, with a
future departure within the 10 minutes. A cancelled, already started or completed ride, and
an expired, cancelled, rejected or pending request do not generate a reminder. A pending
payment that is already past due, or an expired, cancelled, refunding or refunded payment,
also prevents sending. A PIX still `pending` past its deadline waits for the confirmation or
the final expiration, without closing the event, because a late webhook can confirm the
payment while the request stays approved. A `paid` payment remains valid after `expiresAt`.
Having no payment recorded does not change the original rule of an approved request. The
payment read does not acquire a lock, avoiding inverting the lock order used by the
expiration process.

Time changes are checked both on publication and on consumption. An early event waits for
the new window, and an earlier time becomes eligible again on the next cycle. A temporary
FCM failure keeps the event pending and records in `deliveredDeviceIds` the devices already
served: the next attempt sends only to the remaining ones. Invalid tokens are removed.
Repeated or concurrently consumed events do not repeat deliveries confirmed in the
database. With no registered devices, the event is closed.

The target is the instant 10 minutes before departure, with a resolution of 5 seconds plus
the queue/FCM latency. After an unavailability, the system recovers reminders that are
still before departure; after it, it closes without sending. The text states the actual
time in Brasília, and the FCM TTL ends at departure. Android uses a stable tag per event.
FCM and the database do not share a transaction: an interruption after the external accept
and before the commit may repeat a delivery. Likewise, a push already accepted by FCM cannot
be withdrawn after a cancellation; the check protects the sending and the TTL limits
retention.

On Android, tapping the reminder opens Trips, after validating the recipient account.
Notifications are push only, with no internal inbox. The permission remains reachable in the
Notifications row of the Profile and in the onboarding.

## Ride requests

`POST /api/ride-requests` receives `{ "rideId": "uuid" }`. The ride must be published, have
an active driver, depart in more than 30 minutes, not belong to the passenger and still have
a free seat. A pending request already reserves the seat. A passenger cannot keep two pending
or approved requests for the same ride.

The passenger queries their requests at `GET /api/ride-requests/mine`. The driver queries
the requests for their own rides at `GET /api/ride-requests/incoming` and responds with
`POST /api/ride-requests/:id/approve` or `POST /api/ride-requests/:id/reject`. Only pending
requests of rides that have not started yet can be answered.

Creation and approval lock the ride in the database while counting seats, so two simultaneous
requests do not exceed the limit. The search discounts pending and approved requests from the
`seats` field and hides full rides.

The passenger cancels a pending or approved request with
`POST /api/ride-requests/:id/cancel`, while the ride is still awaiting start. After the start
the route responds `409`. Cancelling the ride listing also cancels the pending and approved
requests.

A cancellation by the passenger writes the `request_cancelled` event for the driver in the
same transaction as the status change. The `notification_outbox` dispatcher sends the push to
the driver's registered devices and retries on temporary failures, without undoing the
cancellation. Tapping it opens the requests center screen (`/solicitacoes`). Charges not yet
paid are cancelled; confirmed payments follow the asynchronous refund flow. Writing the
notice does not depend on the success of that financial processing. The migration
`0016_notify_request_cancellation` must be applied before publishing the updated API.

## Ratings (`/api/rides/:id/ratings`)

Once the ride is `completed`, driver and passenger rate each other. The approved passenger
rates the driver; the driver rates each approved passenger. The score goes from 1 to 5 and
the comment is optional (up to 500 characters, empty becomes `null`).

- `GET /api/rides/:id/ratings` lists who the user can rate on the ride and the rating they
  already sent to each one. `canRate` is only `true` with the ride completed.
- `POST /api/rides/:id/ratings` receives `{ "rateeId": "uuid", "score": 5, "comment": "..." }`.
- `GET /api/ratings/pending` lists the user's last 20 completed rides (driver or approved
  passenger) in which there is still someone to rate.

One rating per rater, ratee and ride (unique index `ratings_ride_rater_ratee_unique`): the
driver of a ride with two passengers sends two ratings, one to each. Someone who did not take
part in the ride, or took part without an approved request, receives `404`, as with live
tracking. A ride that is not completed responds `409`, and so does rating the same person
again. The average score is left to the public profile, which reads the `ratings` table
(index by `ratee_id`).

To simulate this on the development database, `npm run seed:rides` creates four test rides
between two existing accounts, set with `SEED_DRIVER_EMAIL` and `SEED_PASSENGER_EMAIL`: one
completed to rate, one published that passed the 15 minutes of tolerance (the scheduler
cancels it for driver no-show), one departing in 3 hours with an approved request and one
departing in 5 hours with a pending request. All of them start with `Seed` in the origin
address, and `npm run seed:rides:clean` deletes all of them, with their requests and ratings.

## PIX payment and refund

The payment is born at approval. `POST /api/ride-requests/:id/approve` approves the request
and then generates the PIX charge on Asaas (customer, charge with split and QR code). The
amount is the fare plus the transaction fee, and the split transfers the fare to the driver's
subaccount, capped at what remains of the charge after the Asaas PIX fee
(`ASAAS_PIX_FEE_CENTS`, which Asaas deducts before the split and refuses a split larger than
the net amount). Each call to Asaas has a 3-second limit and is retried up to 3 times. If
the charge cannot be generated, the approval goes back to pending and the route responds
`502`, so a seat is never held without a way to pay for it.

The charge is valid for 15 minutes. The passenger reads the QR code and the copy-and-paste
code at `GET /api/payments/ride-requests/:id`. Each query checks the payment on Asaas, so the
confirmation shows up even if the webhook is late. Asaas reports the payment at
`POST /api/payments/webhooks/asaas`, protected by the `asaas-access-token` header
(`ASAAS_WEBHOOK_TOKEN`). Register the webhook in Asaas, Integrações, Webhooks, with the
received, confirmed and refunded charge events, and the API's public URL. Without a public
URL (running locally), the app still confirms the payment through the query.

Expiration and refund run asynchronously through the RabbitMQ `unicarona.payments` queue
(see "Messaging"), with the API's own events worker consuming:

- **`payments.expire` event.** Published by the scheduler (`PaymentsScheduler`, every 5
  seconds) for each pending charge older than 15 minutes. The consumer (`PaymentsConsumer`)
  checks on Asaas whether the payment had already come in; if not, the charge becomes
  `expired`, the request becomes `expired` (the seat returns to the search), the charge is
  cancelled on Asaas and the driver receives the `seat_released` notification.
- **`payments.refund` event.** `PaymentsService.refundForRequest(requestId)` is the function
  reused by the automatic cancellation (`refundForRide` goes through it for each passenger
  of the ride). A paid charge becomes `refund_pending` and the event is published right away,
  so the consumer calls the refund on Asaas within seconds (the limit is 2 minutes). If Asaas
  fails, the refund is retried with increasing wait. A charge not yet paid is just cancelled.
  A payment that arrives after expiration or cancellation is also refunded. Going through the
  same function: the passenger who cancels their own request and the driver who cancels the
  ride (every passenger who already paid is refunded), besides the automatic cancellation for
  driver no-show.

**Automatic refund authorization.** Asaas treats creating a PIX refund as a critical
operation and leaves the refund in `AWAITING_CRITICAL_ACTION_AUTHORIZATION` until someone
authorizes it in the dashboard. To authorize automatically, enable in Asaas, Integrações,
Mecanismos de segurança, webhook validation with the URL
`POST /api/payments/webhooks/asaas/authorizations`, the same token as `ASAAS_WEBHOOK_TOKEN`
and the option "Ativar autorização de saque para estornos Pix". The route approves only the
PIX refund of an amount the platform itself requested within the last hour and refuses any
other operation (for example, a transfer). Asaas must be able to reach the URL: in
development use a tunnel (such as `cloudflared tunnel --url http://localhost:8000`) and, in
production, the API's public URL.

**Known sandbox limitation.** With the payment simulated through the sandbox dashboard
("Confirmar pagamento"), the paying account is fictitious (branch `0`, account `0000000`).
The refund is requested, our route authorizes it (it shows `Aprovado` in the authorization
logs), but Asaas then cancels the return transfer and the payment stays `refund_pending`. To
see a refund complete you need a payment made from another sandbox account, one with a real
account to receive the return.

The database is the source of truth and the queue only delivers the work: consumers check the
state before acting (so a repeated event does not refund twice) and the scheduler republishes
whatever is still pending. That is why a lost event or a broker that is down only delays the
expiration or the refund, which happen as soon as the queue is back. Without `AMQP_URL`, the
API starts, but no payment event is published.

Asaas requires the payer's CPF to generate the PIX, so the customer created on Asaas uses the
CPF from the passenger's sign-up. Whoever has not provided the CPF yet (old accounts) cannot
request a seat: the API responds `409` asking them to fill in the CPF in the profile.

## Authentication

JWT login through Passport (`passport-jwt`), in two pieces:

| Token         | Format                                          | Validity | Stored on the server                           |
| ------------- | ----------------------------------------------- | -------- | ---------------------------------------------- |
| Access token  | HS256 JWT with `sub` (user) and `sid` (session) | 1 hour   | No                                             |
| Refresh token | `<session id>.<256-bit random secret>`          | 30 days  | Only the SHA-256 hash, in the `sessions` table |

Each login creates a row in `sessions`. On every protected request, the API checks the JWT
signature and also that the session is still active and the account is still active. That is
why logout and account deactivation cut access immediately, without waiting for the token to
expire.

### Web and mobile receive the token in different ways

| Client | How it identifies itself  | Where it receives the tokens                               | How it sends the access token   |
| ------ | ------------------------- | ---------------------------------------------------------- | ------------------------------- |
| Web    | Default (no header)       | `HttpOnly`, `SameSite=Lax` cookies, `Secure` in production | The browser sends the cookie    |
| Mobile | `X-Client: mobile` header | In the response body                                       | `Authorization: Bearer <token>` |

- **Web:** the page's JavaScript never reads the tokens. Both cookies use the `/` path,
  because the Nuxt server needs them when rendering protected pages (see the web app's
  README, "Authentication" section).
- **Mobile:** the app stores both tokens in `expo-secure-store` (Android Keystore, encrypted
  by the system), never in AsyncStorage. The refresh token goes in the body of
  `/api/auth/refresh` and `/api/auth/logout`.
- **Web and the website proxy:** the website (Vercel) and the API (Render) are on different
  domains, and the browser would treat the cookies as third-party (Safari and Firefox block
  them). That is why the browser never calls the API directly: it calls `/api` on the website
  itself, and the Nuxt server forwards it to the API (`server/api/[...path].ts` in the web
  app). The cookies stay the website's.
- **Visitor IP behind the proxy:** to the API, every call from the website would come from the
  Vercel server's IP, and the attempt limit would apply to everyone together. The proxy sends
  the real IP in the `X-Web-Client-IP` header along with the `X-Web-Proxy-Secret` secret. The
  API only accepts that IP when the secret matches `WEB_PROXY_SECRET` (constant-time
  comparison) and then removes the secret header (`src/common/client-ip.ts`). Without the
  secret configured, the connection IP applies.
- A session created on web only refreshes as web, and a mobile one only as mobile. A phone
  refresh token pasted into a cookie, or the reverse, is refused.

### Client flow

1. `POST /api/auth/login` with `{ email, password }`.
2. Normal calls with the access token (cookie on web, `Authorization` on mobile).
3. If a protected call returns `401`: call `POST /api/auth/refresh` once and repeat the call.
   If the refresh also returns `401`, send the user to the login screen.
4. Sign out: `POST /api/auth/logout`, with the access token (cookie on web, `Authorization`
   on mobile). If it has already expired, send the refresh token (cookie on web, body on
   mobile with `X-Client: mobile`). Logout responds `204` even without a session to end, so
   repeating the call causes no error.

The refresh token changes on every renewal (rotation). The previous one stops working; if it
is used again after 30 seconds, the API understands it was stolen and ends the whole session.
Within those 30 seconds the attempt is only refused, so the app is not dropped when two
requests renew at the same time.

### Error responses

Messages are returned in Portuguese, ready to display to the user.

| Situation                                               | Status | Message                                                                |
| ------------------------------------------------------- | ------ | ---------------------------------------------------------------------- |
| Unknown email, wrong password or inactive account       | `401`  | E-mail ou senha incorretos.                                            |
| Invalid, expired, revoked or reused refresh             | `401`  | Sua sessão expirou. Faça login novamente.                              |
| Protected route without a valid token                   | `401`  | Faça login para continuar.                                             |
| More than 5 logins per minute for the same email and IP | `429`  | Muitas tentativas em pouco tempo. Aguarde um minuto e tente novamente. |

Login never says which piece of data is wrong, and takes the same time when the email does not
exist (bcrypt runs against a fake hash), so it does not reveal who has an account.

### New routes

Every route is born protected by the global guard (`JwtAuthGuard`). To open a route, use
`@Public()`; to know who is logged in, `@CurrentUser()`:

```ts
@Get('me')
me(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getProfile(user.userId);
}
```

## Passenger and driver

There is no account type or role stored on the user: every registered student is a passenger
and can be a driver (RF001). The difference shows up in three places:

- **Offering rides is an account option.** The profile has the `offersRides` switch, which the
  student toggles in the profile through the "Motorista" (on) or "Passageiro" (off)
  perspective. In passenger mode, the account keeps taking rides normally.
- **Permission to publish.** Only someone in driver mode with an active payout wallet on Asaas
  can publish a listing (RF010 and RF011). The publish ride route checks this in the
  database.
- **Role on each ride.** The driver is whoever published the listing (the ride's `driver_id`);
  the passenger is whoever has a request for it. Approving, rejecting, starting and finishing
  a ride check that the token's user is that ride's driver; cancelling a request checks that
  they are its passenger.

That is why the login JWT carries only the user id (`sub`), with no role. A role in the token
would be out of date the moment the student turned ride offering on or off, until the next
login.

## Structure

```
src/
  common/         Middlewares, Zod validation, Swagger and shared utilities
  config/         Environment variable schema and validation
  database/       Postgres connection and schema aggregation
  firebase/       FCM credential and service account verification
  messaging/      RabbitMQ broker and events worker
  auth/           Login, refresh, logout, sessions, global guard and decorators
  health/         API and database availability check
  storage/        File upload (Supabase Storage behind the FileStorage abstraction)
  testing/        In-memory database (PGlite) and fakes for the integration tests
  users/          User sign-up and profile: validation, password, profile photo, devices
  wallets/        Driver wallet: Asaas subaccount, simulated onboarding and lock guard
  rides/          Rides: publish, edit, cancel, start, complete, fixed price and no-show cancellation
  ride-requests/  Seat requests: create, approve, reject and cancel
  tracking/       Live driver location and route planning
  ratings/        Ratings between driver and passenger after the ride
  metrics/        Personal metrics as a driver and as a passenger
  notifications/  Push notifications (FCM) and boarding reminders
  payments/       PIX charge, Asaas webhook, producer and consumer of expiration and refund events
  places/         Address suggestions (LocationIQ behind the PlacesGateway abstraction)
  postal-codes/   Postal code (CEP) lookup (ViaCEP behind the PostalCodeGateway abstraction)
  main.ts         Bootstrap: helmet, HTTPS, CORS, /api prefix
drizzle/          Generated migrations (versioned)
```

## Security

- `helmet` applies the security HTTP headers (CSP, HSTS, `nosniff`, among others).
- CORS restricted to the origins declared in `CORS_ORIGINS`.
- HTTPS/TLS (RNF001): TLS is terminated by the hosting platform, which forwards the original
  protocol in the `x-forwarded-proto` header. When `NODE_ENV=production`, a request that
  arrived over HTTP is redirected to HTTPS with status 308. In development the redirect is
  off and the API answers over HTTP.
