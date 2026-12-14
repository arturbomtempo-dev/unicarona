import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import { ACCESS_COOKIE } from '../../auth/auth-transport.js';
import { BEARER_AUTH, COOKIE_AUTH } from './api-docs.decorators.js';

export const SWAGGER_PATH = 'docs';

const DESCRIPTION = `
UniCarona API, a carpooling platform for university students.

## Authentication

Every route requires login, except those marked as public. Login returns two tokens:

- **Access token** (JWT, 1 hour): identifies the user on every request.
- **Refresh token** (30 days): exchanged for new tokens at \`POST /api/auth/refresh\`. It changes on every use.

**Web:** tokens are set in \`HttpOnly\` cookies and the browser sends them automatically.
**Mobile:** send the \`X-Client: mobile\` header on login; the tokens come back in the body and the
access token is sent as \`Authorization: Bearer <token>\`.

To try it here: log in with \`X-Client: mobile\`, copy the \`accessToken\` and paste it into
**Authorize** (\`bearer\` scheme).

## Errors

Every error follows the format \`{ statusCode, error, message }\`, with \`message\` in Portuguese,
ready to display. Validation errors (\`400\`) also include \`errors\`, with the list of fields.
On receiving \`401\` from a protected route, call refresh once and retry the request.
`.trim();

export function buildOpenApiDocument(app: INestApplication, version: string): OpenAPIObject {
    const config = new DocumentBuilder()
        .setTitle('UniCarona API')
        .setDescription(DESCRIPTION)
        .setVersion(version)
        .addBearerAuth(
            {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'Access token returned by login with `X-Client: mobile`.',
            },
            BEARER_AUTH
        )
        .addCookieAuth(
            ACCESS_COOKIE,
            {
                type: 'apiKey',
                in: 'cookie',
                description: 'HttpOnly cookie set by the browser login (web client).',
            },
            COOKIE_AUTH
        )
        .addTag('Health', 'API and database availability')
        .addTag('Authentication', 'Login, session refresh, logout and password change')
        .addTag('Users', 'Sign up, profile and account deletion')
        .addTag('Devices', 'FCM tokens linked to the account for Android notifications')
        .addTag('Wallet', 'Driver payout wallet on Asaas and onboarding progress')
        .addTag('Postal codes', 'Address lookup by postal code (CEP)')
        .addTag('Ride requests', 'Requesting, approving, rejecting and cancelling a seat on a ride')
        .addTag('Rides', 'Publishing, searching, editing, cancelling and completing rides')
        .addTag('Ratings', 'Mutual ratings between drivers and passengers')
        .addTag('Metrics', 'Personal indicators as a driver and as a passenger')
        .addTag('Payments', 'PIX charges and Asaas webhooks')
        .addTag('Addresses', 'Address suggestions for ride origin and destination')
        .addTag('Live tracking', 'Real-time driver location during a ride')
        .build();

    return SwaggerModule.createDocument(app, config);
}

export function setupSwagger(app: INestApplication, version: string): void {
    SwaggerModule.setup(SWAGGER_PATH, app, () => buildOpenApiDocument(app, version), {
        useGlobalPrefix: true,
        jsonDocumentUrl: `${SWAGGER_PATH}/json`,
        customSiteTitle: 'UniCarona API | Documentation',
        swaggerOptions: {
            persistAuthorization: true,
            displayRequestDuration: true,
            docExpansion: 'list',
            tagsSorter: 'alpha',
        },
    });
}
