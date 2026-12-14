import { NestFactory } from '@nestjs/core';
import type { App } from 'firebase-admin/app';
import { AppModule } from '../app.module.js';
import { FIREBASE_APP } from './firebase.module.js';

async function verifyCredentials() {
    const context = await NestFactory.createApplicationContext(AppModule, {
        logger: ['error'],
    });

    try {
        const app = context.get<App>(FIREBASE_APP);
        const token = await app.options.credential!.getAccessToken();

        console.log(`Valid credential. Project: ${app.options.projectId}`);
        console.log(`Access token obtained, expires in ${token.expires_in}s`);
    } finally {
        await context.close();
    }
}

verifyCredentials().catch((error: unknown) => {
    console.error('Invalid credential:', error);
    process.exit(1);
});
