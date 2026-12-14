import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import type { Express } from 'express';
import helmet from 'helmet';
import { trustedProxyClientIp } from './common/client-ip.js';
import { httpsRedirect } from './common/https-redirect.js';

export interface AppSetupOptions {
    isProduction: boolean;
    corsOrigins: string;
    webProxySecret?: string;
}

export function configureApp(
    app: INestApplication,
    { isProduction, corsOrigins, webProxySecret }: AppSetupOptions
): void {
    if (isProduction) {
        (app.getHttpAdapter().getInstance() as Express).set('trust proxy', 1);
    }

    app.use(
        helmet({
            contentSecurityPolicy: {
                directives: { upgradeInsecureRequests: isProduction ? [] : null },
            },
        })
    );
    app.use(trustedProxyClientIp(webProxySecret));
    app.use(cookieParser());
    app.use(httpsRedirect(isProduction));
    app.setGlobalPrefix('api');

    const origins = corsOrigins
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

    app.enableCors({ origin: origins.length > 0 ? origins : true, credentials: true });
}
