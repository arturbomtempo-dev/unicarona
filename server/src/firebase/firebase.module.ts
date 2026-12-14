import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getMessaging, type Messaging } from 'firebase-admin/messaging';
import type { Env } from '../config/env.schema.js';

export const FIREBASE_APP = Symbol('FIREBASE_APP');
export const FIREBASE_MESSAGING = Symbol('FIREBASE_MESSAGING');

@Global()
@Module({
    providers: [
        {
            provide: FIREBASE_APP,
            inject: [ConfigService],
            useFactory: (config: ConfigService<Env, true>): App => {
                if (getApps().length > 0) {
                    return getApp();
                }

                const account = config.get('FIREBASE_SERVICE_ACCOUNT_BASE64', {
                    infer: true,
                });

                return initializeApp({
                    projectId: account.project_id,
                    credential: cert({
                        projectId: account.project_id,
                        clientEmail: account.client_email,
                        privateKey: account.private_key,
                    }),
                });
            },
        },
        {
            provide: FIREBASE_MESSAGING,
            inject: [FIREBASE_APP],
            useFactory: (app: App): Messaging => getMessaging(app),
        },
    ],
    exports: [FIREBASE_APP, FIREBASE_MESSAGING],
})
export class FirebaseModule {}
