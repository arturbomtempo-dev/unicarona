# UniCarona

**UniCarona** is a carpooling platform built exclusively for university students. Drivers publish rides at a fixed price, passengers search by route and day and request a seat, and the approval generates a **PIX** charge that is split automatically between driver and platform, with automatic refunds on cancellations. Access is restricted to students with a verified institutional `.edu.br` email, which makes the community trustworthy and the cost of daily commutes predictable.

The system is a monorepo with an **Android app** (Expo and React Native), a **web dashboard** (Nuxt) and a **REST API** (NestJS) on top of PostgreSQL, PostGIS, Supabase Realtime and RabbitMQ. All 41 functional requirements were implemented, the architecture was evaluated with the **ATAM** method and the six non-functional requirements were measured. The whole infrastructure runs on free tiers.

---

## 🚧 Project Status

![Status](https://img.shields.io/badge/Status-Complete-2ea44f?style=for-the-badge)
![Functional requirements](https://img.shields.io/badge/Functional_requirements-41%2F41-007ec6?style=for-the-badge)
![Tests](https://img.shields.io/badge/Tests-2245_passing-2ea44f?style=for-the-badge&logo=vitest&logoColor=white)
[![License](https://img.shields.io/badge/Code-MIT-007ec6?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](./LICENSE.md)
[![Docs license](https://img.shields.io/badge/Docs-CC_BY_4.0-007ec6?style=for-the-badge&logo=creativecommons&logoColor=white)](./docs/LICENSE.md)

![NestJS](https://img.shields.io/badge/NestJS-12-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)
![Nuxt](https://img.shields.io/badge/Nuxt-4-00DC82?style=for-the-badge&logo=nuxtdotjs&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-SDK_57-000020?style=for-the-badge&logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React_Native-0.86-007ec6?style=for-the-badge&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5%20%7C%206-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-24-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-PostGIS-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Realtime-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)
![RabbitMQ](https://img.shields.io/badge/RabbitMQ-CloudAMQP-FF6600?style=for-the-badge&logo=rabbitmq&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-Jest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)

---

## 📚 Table of Contents

- [Project Status](#-project-status)
- [Table of Contents](#-table-of-contents)
- [Useful Links](#-useful-links)
- [About the Project](#-about-the-project)
- [Key Features](#-key-features)
- [Tech Stack](#-tech-stack)
- [Architecture](#-architecture)
- [Getting Started](#-getting-started)
  - [Prerequisites](#prerequisites)
  - [Environment Variables](#environment-variables)
  - [Installing and Running](#installing-and-running)
  - [Database](#database)
- [Deployment](#-deployment)
- [Project Structure](#-project-structure)
- [Demo](#-demo)
- [Tests](#-tests)
- [Documentation and References](#-documentation-and-references)
- [Authors](#-authors)
  - [Author](#author)
  - [Collaborators](#collaborators)
- [Contributing](#-contributing)
- [Acknowledgements](#-acknowledgements)
- [License](#-license)

---

## 🔗 Useful Links

- 🌐 **Web app:** [unicarona-app.vercel.app](https://unicarona-app.vercel.app)
  > The student dashboard in production, hosted on Vercel.
- 🖥️ **API:** [unicarona-api.onrender.com/api](https://unicarona-api.onrender.com/api/health)
  > The production API on Render. Swagger is turned off in production and available locally at `/api/docs`.
- 📱 **Android app:** internal-distribution APK, built through EAS Build for every release (see [Deployment](#-deployment)).
- 🎬 **Demo video:** [Watch on YouTube](https://www.youtube.com/watch?v=k_cgXKXcvXs)
- 🎤 **Final presentation:** [apresentacao-unicarona.vercel.app](https://apresentacao-unicarona.vercel.app/)
- 📖 **Documentation:** [Architecture document](./docs/README.md), [ATAM report](./docs/atam/atam-report.md) and the READMEs of each package.

---

## 📝 About the Project

University students spend a significant part of their budget on the daily commute, and the rides arranged in informal groups offer neither identity verification nor payment guarantees. UniCarona turns that practice into a structured service:

- **Why it exists:** public transport is expensive and slow on many academic routes, while many cars travel with empty seats.
- **The problem it solves:** the lack of trust (who is getting in the car), of payment guarantees (no-shows and unpaid shares) and of coordination (confirmation, cancellations and refunds) in informal carpools.
- **Context:** it was developed as the interdisciplinary project of the Software Engineering course at PUC Minas (2026/2), by a team of six students, and is now maintained as a portfolio project.
- **Where it applies:** any university community that shares routes between homes and campuses, starting with Belo Horizonte.

The product documentation (in Portuguese) covers the business model, personas, requirements, modeling, wireframes, heuristic evaluation, solution design, architecture evaluation and test plan. See [Documentation and References](#-documentation-and-references).

---

## ✨ Key Features

- **Institutional authentication:** sign-up restricted to `.edu.br` emails, JWT access tokens with rotating refresh tokens, and `HttpOnly` cookies on web.
- **Rides:** drivers publish rides with a fixed price (R$ 6.00: R$ 5.01 fare plus R$ 0.99 service fee), edit seats and time, and cancel them.
- **Proximity search:** passengers find rides within 1 km of the chosen origin and destination, using PostGIS spatial queries with GiST indexes.
- **PIX payments:** approving a request generates a PIX charge through Asaas, with automatic split between driver and platform and automatic refunds.
- **Live tracking:** the driver's position is relayed through Supabase Realtime, and the route is planned with LocationIQ.
- **Notifications:** push notifications through Firebase Cloud Messaging, including a boarding reminder 10 minutes before departure.
- **No-show protection:** rides not started 15 minutes after departure are cancelled automatically, and paying passengers are refunded.
- **Mutual ratings:** drivers and passengers rate each other after the ride, with history and receipts.
- **Personal metrics:** completed rides, passengers transported, average rating and earnings per role.
- **Driver wallet:** payout wallet backed by an Asaas subaccount, with onboarding progress and transfer details.
- **Address helpers:** address suggestions for origin and destination (LocationIQ) and postal code lookup (ViaCEP).
- **Single account, two perspectives:** every student can ride as a passenger or offer rides as a driver.

---

## 🧰 Tech Stack

The tools below were used to build the project. Exact versions are pinned in each package's `package.json`.

### 🖥️ Back-end ([`server`](./server))

- **Runtime and language:** Node.js 24 and TypeScript
- **Framework:** NestJS 12, organized as a modular monolith
- **Database:** PostgreSQL on Supabase, with PostGIS for geospatial search
- **ORM and migrations:** Drizzle ORM and drizzle-kit (versioned SQL migrations)
- **Validation:** Zod, shared between DTOs, environment variables and Swagger documentation
- **Authentication:** Passport JWT, bcrypt and `helmet`, with throttling on sensitive routes
- **Messaging:** RabbitMQ (CloudAMQP) with an in-process events worker
- **Documentation:** Swagger and OpenAPI, generated from the code
- **Quality:** Vitest, PGlite (in-memory Postgres with PostGIS), Supertest, k6, oxlint and Prettier

### 💻 Web ([`web`](./web))

- **Framework:** Nuxt 4 with server-side rendering and Vue 3
- **Language:** TypeScript
- **Styling:** Tailwind CSS 4, shadcn-vue and Reka UI, driven by shared design tokens
- **HTTP:** axios, behind a Nuxt server proxy (BFF) that keeps the session cookies on the site's own domain
- **Quality:** Vitest, Nuxt test utils with happy-dom, ESLint and Prettier

### 📱 Mobile ([`mobile`](./mobile))

- **Framework:** React Native 0.86 with Expo SDK 57 and Expo Router
- **Language:** TypeScript
- **Styling:** NativeWind 4 (Tailwind CSS) with the same design tokens as the web
- **Native capabilities:** Expo Location and Task Manager (background location), Expo Notifications (FCM), Expo Secure Store, MapLibre with OpenFreeMap (no Google Maps)
- **Quality:** Jest with Testing Library, ESLint and Prettier

### ⚙️ Infrastructure and Integrations

- **Hosting:** Render (API), Vercel (web) and EAS Build (Android APK)
- **Data and realtime:** Supabase (PostgreSQL, Storage and Realtime)
- **Messaging:** CloudAMQP (managed RabbitMQ)
- **Payments:** Asaas (PIX, subaccounts and split), sandbox environment only
- **Maps and addresses:** LocationIQ, ViaCEP and OpenFreeMap
- **Push notifications:** Firebase Cloud Messaging

---

## 🧱 Architecture

UniCarona follows a **client-server architecture with a modular monolith on the back-end**. Two clients (the Android app and the Nuxt web dashboard) talk to a single NestJS API, which owns the business rules and talks to the database, the message broker and the external services.

- **Modular monolith:** one NestJS application, split into domain modules (`auth`, `users`, `wallets`, `rides`, `ride-requests`, `payments`, `tracking`, `ratings`, `metrics`, `notifications`, `places`, `postal-codes`). Each module owns its controllers, services, repositories, DTOs and Drizzle tables. A monolith keeps the operational cost low, which matters because the whole system runs on free tiers.
- **Asynchronous work through events:** operations that do not need an immediate response (payment expiration, refunds, push notifications, no-show cancellation) are published to RabbitMQ queues and consumed by an events worker running inside the API process. The database is the source of truth and consumers re-check state before acting, so repeated or lost events only delay the work.
- **Transactional outbox:** notifications are written to a `notification_outbox` table in the same transaction as the state change, then dispatched with retries.
- **BFF on the web:** the browser never calls the API directly. It calls `/api` on the site and the Nuxt server forwards the request, so session cookies are first-party even with the site on Vercel and the API on Render.
- **Single account:** there is no user type stored on the account. Passenger and driver are perspectives of the same user, and the role in each ride is derived from the data.
- **Gateways behind abstractions:** Asaas, LocationIQ, ViaCEP, Supabase Storage and the message broker sit behind interfaces, which keeps the domain testable with in-memory fakes.
- **Trade-offs:** a single API process keeps deployment simple but couples scaling of every module. The ATAM evaluation documents the scenarios, risks and sensitivity points.

### Diagrams

The main diagrams are part of the architecture document ([modeling](./docs/05-modeling.md) and [architecture evaluation](./docs/09-architecture-evaluation.md)).

|                                    Architecture overview                                     |                                   Components and deployment                                    |
| :------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------: |
| <img src="./docs/diagrams/architecture.png" alt="Architecture overview diagram" width="400"> | <img src="./docs/diagrams/components.png" alt="Components and deployment diagram" width="400"> |
|                                      **Class diagram**                                       |                                      **Data model (ERD)**                                      |
|           <img src="./docs/diagrams/classes.png" alt="Class diagram" width="400">            |        <img src="./docs/diagrams/er.svg" alt="Entity-relationship diagram" width="400">        |

---

## 🔧 Getting Started

### Prerequisites

- **Node.js 24** and **npm 10 or later** (the version is pinned in [`server/.node-version`](./server/.node-version))
- **Git**
- **Android Studio** with an emulator, or an Android phone, to run the app (the app uses native libraries, so it does **not** run on Expo Go and needs a development build)
- Accounts on the services used by the API: **Supabase**, **Firebase**, **Asaas (sandbox)**, **LocationIQ** and **CloudAMQP** (all on free plans)

> You can explore the web app and the mobile app without any backend by turning on mock mode (`NUXT_PUBLIC_USE_MOCK=true` on web and `EXPO_PUBLIC_USE_MOCK=true` on mobile).

### Environment Variables

Each package validates its environment at startup and ships a versioned `.env.example`. Real `.env` files are never committed.

| Package  | Main variables                                                                                                                                                                  | Reference                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `server` | `DATABASE_URL`, `JWT_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `FIREBASE_SERVICE_ACCOUNT_BASE64`, `ASAAS_API_KEY`, `LOCATIONIQ_API_KEY`, `AMQP_URL`, `CORS_ORIGINS` | [Environment variables](./server/README.md#environment-variables) |
| `web`    | `NUXT_API_PROXY_TARGET`, `NUXT_WEB_PROXY_SECRET`, `NUXT_PUBLIC_USE_MOCK`, `NUXT_PUBLIC_DESIGN_SYSTEM_ENABLED`                                                                   | [Environment variables](./web/README.md#environment-variables)    |
| `mobile` | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_USE_MOCK`                                                                                                                                   | [Environment variables](./mobile/README.md#environment-variables) |

The server's README explains how to obtain each credential (Firebase service account, Supabase keys, Asaas sandbox key, LocationIQ token and the CloudAMQP URL). `EXPO_PUBLIC_*` and `NUXT_PUBLIC_*` variables are bundled into the clients: never put secrets in them.

### Installing and Running

Clone the repository and start the three packages in separate terminals.

```bash
git clone https://github.com/arturbomtempo-dev/unicarona.git
cd unicarona
```

**1. Back-end** (API on `http://localhost:8000/api`):

```bash
cd server
npm install
cp .env.example .env   # fill in the values
npm run db:migrate
npm run start:dev
```

**2. Web** (site on `http://localhost:3000`):

```bash
cd web
npm ci
cp .env.example .env
npm run dev
```

**3. Mobile** (requires a development build installed on the device or emulator):

```bash
cd mobile
npm ci
cp .env.example .env
npm start
```

On Windows PowerShell, replace `cp` with `Copy-Item`. For the emulator, `EXPO_PUBLIC_API_URL` defaults to `http://10.0.2.2:8000/api`. Building the development client for the first time is described in the [mobile README](./mobile/README.md).

### Database

PostgreSQL runs on Supabase and is accessed through Drizzle ORM. Use the **Session pooler** connection string (port 5432). Migrations live in [`server/drizzle`](./server/drizzle) and are applied with:

```bash
cd server
npm run db:migrate
```

To change the schema, edit the table definitions and run `npm run db:generate`. Every new table must call `.enableRLS()`. The [server README](./server/README.md#database) lists the existing migrations.

---

## 🚀 Deployment

| Package  | Platform  | How it is published                                                                                                                                                |
| -------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `server` | Render    | Built with `npm run build` and started with `npm run start:prod`. The platform terminates TLS and the API redirects HTTP to HTTPS in production.                   |
| `web`    | Vercel    | Published by a GitHub release, never by a commit. The `NUXT_API_PROXY_TARGET` variable points to the Render API.                                                   |
| `mobile` | EAS Build | The `preview` profile generates the internal-distribution APK and the `production` profile is reserved for the store (see [`mobile/eas.json`](./mobile/eas.json)). |

Production environment variables live in each platform's dashboard. Keep the same `WEB_PROXY_SECRET` on Render (`WEB_PROXY_SECRET`) and on Vercel (`NUXT_WEB_PROXY_SECRET`) so the API accepts the visitor IP that the web proxy forwards.

---

## 📂 Project Structure

```
.
├── CONTRIBUTING.md                # Contribution guide (branching, commits, pull requests)
├── LICENSE.md                     # MIT license for the source code
├── README.md                      # This file
│
├── docs/                          # Architecture document and project documentation (Portuguese)
│   ├── 01-introduction.md ... 10-test-plan.md
│   ├── atam/                      # ATAM architecture evaluation report
│   ├── diagrams/                  # Architecture, components, class and ER diagrams
│   ├── images/                    # Wireframes, screenshots and evaluation evidence
│   └── LICENSE.md                 # CC BY 4.0 license for the documentation
│
├── server/                        # NestJS API (modular monolith)
│   ├── src/
│   │   ├── auth/                  # Login, refresh, sessions, global guard
│   │   ├── users/                 # Sign-up, profile, avatars, devices
│   │   ├── wallets/               # Driver wallet (Asaas subaccount)
│   │   ├── rides/                 # Publishing, search, history, no-show cancellation
│   │   ├── ride-requests/         # Seat requests: create, approve, reject, cancel
│   │   ├── payments/              # PIX charges, webhooks, expiration and refunds
│   │   ├── tracking/              # Live location and route planning
│   │   ├── ratings/               # Mutual ratings
│   │   ├── metrics/               # Personal metrics
│   │   ├── notifications/         # Push notifications and boarding reminders
│   │   ├── messaging/             # RabbitMQ broker and events worker
│   │   ├── places/                # Address suggestions (LocationIQ)
│   │   ├── postal-codes/          # Postal code lookup (ViaCEP)
│   │   ├── common/                # Validation, Swagger and shared utilities
│   │   ├── config/                # Environment schema (Zod)
│   │   ├── database/              # Postgres connection and schema
│   │   └── testing/               # In-memory database and fakes
│   ├── drizzle/                   # Versioned SQL migrations
│   ├── test/                      # E2E and load tests (k6)
│   └── scripts/                   # Seed and measurement scripts
│
├── web/                           # Nuxt dashboard
│   ├── app/
│   │   ├── pages/                 # One route per file
│   │   ├── components/            # UI, layout, rides, wallet, ratings and more
│   │   ├── composables/           # useApi, useAuth, useSidebar, useUserMetrics
│   │   ├── lib/                   # API services, form rules and helpers
│   │   ├── layouts/               # default, auth and landing
│   │   └── middleware/            # Private route lock
│   ├── server/api/                # BFF proxy to the API
│   └── shared/                    # Code shared by the site and its server
│
└── mobile/                        # Expo app (Android)
    ├── src/
    │   ├── app/                   # Expo Router routes: (auth), (tabs) and stacked screens
    │   ├── components/            # UI, rides, home, metrics and more
    │   ├── hooks/                 # Session, mode, tracking, notifications
    │   ├── lib/                   # API clients, form rules and device helpers
    │   ├── dev/                   # Design system guide and component lab (dev builds)
    │   └── theme/                 # Generated design tokens
    ├── assets/                    # Icons, branding and map markers
    └── scripts/                   # Environment check and icon generation
```

---

## 🎥 Demo

### 📱 Mobile App

|                                            Driver home                                            |                                             Search results                                             |                                            Seat request                                             |                                            PIX payment                                            |
| :-----------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------: |
| <img src="./docs/images/screenshots/mobile/mobile-home-driver.png" alt="Driver home" width="170"> | <img src="./docs/images/screenshots/mobile/mobile-search-result.png" alt="Search results" width="170"> | <img src="./docs/images/screenshots/mobile/mobile-request-seat.png" alt="Seat request" width="170"> | <img src="./docs/images/screenshots/mobile/mobile-payment-pix.png" alt="PIX payment" width="170"> |

|                                             Request center                                              |                                           Offer a ride                                            |                                           My summary                                            |                                                 Trips awaiting payment                                                  |
| :-----------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------------------------------------: |
| <img src="./docs/images/screenshots/mobile/mobile-request-center.png" alt="Request center" width="170"> | <img src="./docs/images/screenshots/mobile/mobile-offer-ride.png" alt="Offer a ride" width="170"> | <img src="./docs/images/screenshots/mobile/mobile-my-summary.png" alt="My summary" width="170"> | <img src="./docs/images/screenshots/mobile/mobile-trips-awaiting-payment.png" alt="Trips awaiting payment" width="170"> |

The full set of screens, including the light theme and the wireframes, is in [`docs/images`](./docs/images).

### 🌐 Web Dashboard

|                                                    Driver home                                                     |                                                    Ride history                                                     |
| :----------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------------: |
|  <img src="./docs/images/screenshots/web/11-general/web-home-driver-light.png" alt="Web driver home" width="400">  | <img src="./docs/images/screenshots/web/09-history/web-history-trips-light.png" alt="Web ride history" width="400"> |
|                                                    **Summary**                                                     |                                                  **Offer a ride**                                                   |
| <img src="./docs/images/screenshots/web/05-dashboards/web-summary-driver-light.png" alt="Web summary" width="400"> |    <img src="./docs/images/screenshots/web/03-ride/web-offer-ride-light.png" alt="Web offer a ride" width="400">    |

### 💻 API Examples

Health check:

```bash
curl http://localhost:8000/api/health
```

```json
{
  "status": "ok",
  "database": "up",
  "uptime": 1284,
  "timestamp": "2026-12-14T18:30:00.000Z"
}
```

Login from the mobile client (tokens are returned in the body):

```bash
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -H "X-Client: mobile" \
  -d '{"email": "student@university.edu.br", "password": "<password>"}'
```

The response contains `tokenType`, `accessToken`, `refreshToken`, their expiration dates and the `user`. On web (without `X-Client`) the tokens are set in `HttpOnly` cookies instead. Interactive documentation of every route is available at `http://localhost:8000/api/docs` while the API runs locally.

---

## ✅ Tests

The three packages have automated test suites, with **2,245 tests** in total.

| Package  | Tests                          | Tooling                                                     | Command    |
| -------- | ------------------------------ | ----------------------------------------------------------- | ---------- |
| `server` | 679 unit and integration tests | Vitest, PGlite (Postgres with PostGIS in memory), Supertest | `npm test` |
| `web`    | 624 unit and component tests   | Vitest, Nuxt test utils, happy-dom                          | `npm test` |
| `mobile` | 942 unit and screen tests      | Jest, jest-expo, Testing Library                            | `npm test` |

Additional suites on the server:

```bash
npm run test:e2e    # HTTP end-to-end tests (health and HTTPS behavior)
npm run test:load   # k6 load test of the ride search (20 concurrent users)
npm run test:cov    # coverage report in coverage/
```

Static checks, available in every package: `npm run lint`, `npm run typecheck` and `npm run format:check`. The [test plan](./docs/10-test-plan.md) maps every functional requirement to its automated tests.

---

## 🔗 Documentation and References

- **Architecture document (Portuguese):** [`docs/README.md`](./docs/README.md) with introduction, product, business model, requirements, modeling, wireframes, heuristic evaluation, solution design, architecture evaluation and test plan.
- **Architecture evaluation:** [ATAM report](./docs/atam/atam-report.md) and the [measurements of the six non-functional requirements](./docs/09-architecture-evaluation.md).
- **Back-end:** [`server/README.md`](./server/README.md) covers environment, database, messaging, routes and the payment flow.
- **Web:** [`web/README.md`](./web/README.md) covers authentication, structure and conventions.
- **Mobile:** [`mobile/README.md`](./mobile/README.md) covers the development build, structure and troubleshooting.
- **Style guide:** [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) and the [contribution guide](./CONTRIBUTING.md).
- **Frameworks:** [NestJS](https://docs.nestjs.com/), [Nuxt](https://nuxt.com/docs), [Expo](https://docs.expo.dev/), [Drizzle ORM](https://orm.drizzle.team/docs/overview), [Supabase](https://supabase.com/docs) and [Asaas API](https://docs.asaas.com/).

---

## 👥 Authors

### Author

| 👤 Name              | 🖼️ Photo                                                                                                                         | :octocat: GitHub                                                                                                                                                                               | 💼 LinkedIn                                                                                                                                                                                               | 📤 Gmail                                                                                                                                                                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Artur Bomtempo Colen | <div align="center"><img src="https://avatars.githubusercontent.com/u/96635074?v=4" width="70" alt="Artur Bomtempo Colen"></div> | <div align="center"><a href="https://github.com/arturbomtempo-dev"><img src="https://arturbomtempo-dev.github.io/arturbomtempo-cdn/assets/icons/github.png" width="50" alt="GitHub"></a></div> | <div align="center"><a href="https://www.linkedin.com/in/artur-bomtempo/"><img src="https://arturbomtempo-dev.github.io/arturbomtempo-cdn/assets/icons/linkedin.png" width="50" alt="LinkedIn"></a></div> | <div align="center"><a href="mailto:arturbcolen@gmail.com"><img src="https://arturbomtempo-dev.github.io/arturbomtempo-cdn/assets/icons/gmail.png" width="60" alt="Gmail"></a></div> |

### Collaborators

UniCarona was built as a team project. These are the students who developed it together with the author.

| 👤 Name                          | 🖼️ Photo                                                                                                                                      | :octocat: GitHub                                                                                                                                                                               |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Eduarda Vieira Gonçalves         | <div align="center"><img src="https://avatars.githubusercontent.com/u/159597766?v=4" width="70" alt="Eduarda Vieira Gonçalves"></div>         | <div align="center"><a href="https://github.com/eduardavieira-dev"><img src="https://arturbomtempo-dev.github.io/arturbomtempo-cdn/assets/icons/github.png" width="50" alt="GitHub"></a></div> |
| Eric Gregório Leal               | <div align="center"><img src="https://avatars.githubusercontent.com/u/181984841?v=4" width="70" alt="Eric Gregório Leal"></div>               | <div align="center"><a href="https://github.com/Eric-Leal"><img src="https://arturbomtempo-dev.github.io/arturbomtempo-cdn/assets/icons/github.png" width="50" alt="GitHub"></a></div>         |
| Giuliano Libanio Beghini Percope | <div align="center"><img src="https://avatars.githubusercontent.com/u/112990487?v=4" width="70" alt="Giuliano Libanio Beghini Percope"></div> | <div align="center"><a href="https://github.com/GiulianoLBP"><img src="https://arturbomtempo-dev.github.io/arturbomtempo-cdn/assets/icons/github.png" width="50" alt="GitHub"></a></div>       |
| Laura Campos Pontara Lopes       | <div align="center"><img src="https://avatars.githubusercontent.com/u/179180583?v=4" width="70" alt="Laura Campos Pontara Lopes"></div>       | <div align="center"><a href="https://github.com/LauraPontara"><img src="https://arturbomtempo-dev.github.io/arturbomtempo-cdn/assets/icons/github.png" width="50" alt="GitHub"></a></div>      |
| Sthel Felipe Torres              | <div align="center"><img src="https://avatars.githubusercontent.com/u/130579600?v=4" width="70" alt="Sthel Felipe Torres"></div>              | <div align="center"><a href="https://github.com/SthelTorres"><img src="https://arturbomtempo-dev.github.io/arturbomtempo-cdn/assets/icons/github.png" width="50" alt="GitHub"></a></div>       |

---

## 🤝 Contributing

Contributions are welcome. The short version:

1. Fork the project.
2. Create a branch for your change (`git checkout -b feat/my-feature`).
3. Commit your changes using [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) (`git commit -m 'feat: add my feature'`).
4. Push the branch (`git push origin feat/my-feature`).
5. Open a **Pull Request**.

Before opening it, run `lint`, `typecheck` and `test` in every package you changed. Branch naming, commit rules and the review process are described in [`CONTRIBUTING.md`](./CONTRIBUTING.md).

---

## 🙏 Acknowledgements

UniCarona started as a team project of the Software Engineering course at PUC Minas, and this repository would not exist without the people involved:

- **The team:** the [collaborators](#collaborators) who designed, built and tested the project together with the author.
- [**Software Engineering at PUC Minas**](https://www.pucminas.br/): for the academic structure, the interdisciplinary project format and the emphasis on documented, evaluated architecture.
- **Open source communities:** the maintainers of NestJS, Nuxt, Expo, Drizzle ORM, Supabase and the many libraries that make a project like this possible on free tiers.

---

## 📄 License

The source code is distributed under the **[MIT License](./LICENSE.md)**. The documentation, diagrams and images in [`docs`](./docs) are licensed under **[CC BY 4.0](./docs/LICENSE.md)**.
