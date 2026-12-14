import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';

async function createApp(isProduction = false): Promise<INestApplication> {
    const moduleFixture: TestingModule = await Test.createTestingModule({
        imports: [AppModule],
    }).compile();

    const app = moduleFixture.createNestApplication();
    configureApp(app, { isProduction, corsOrigins: '' });
    await app.init();

    return app;
}

describe('Health (e2e)', () => {
    let app: INestApplication;

    afterEach(async () => {
        await app.close();
    });

    it('GET /api/health returns 200 with status ok and the database reachable', async () => {
        app = await createApp();

        const response = await request(app.getHttpServer()).get('/api/health').expect(200);

        expect(response.body.status).toBe('ok');
        expect(response.body.database).toBe('up');
    });

    it('serves the route only under the /api prefix', async () => {
        app = await createApp();

        await request(app.getHttpServer()).get('/health').expect(404);
    });

    it('applies the helmet security headers', async () => {
        app = await createApp();

        const response = await request(app.getHttpServer()).get('/api/health');

        expect(response.headers['x-content-type-options']).toBe('nosniff');
        expect(response.headers['strict-transport-security']).toBeDefined();
    });

    it('in production, redirects to https when the request arrives over http', async () => {
        app = await createApp(true);

        const response = await request(app.getHttpServer()).get('/api/caronas').expect(308);

        expect(response.headers.location).toContain('https://');
    });

    it('in production, responds normally when the proxy reports https', async () => {
        app = await createApp(true);

        await request(app.getHttpServer())
            .get('/api/health')
            .set('x-forwarded-proto', 'https')
            .expect(200);
    });

    it('in production, serves health without redirecting, for the hosting health check', async () => {
        app = await createApp(true);

        const response = await request(app.getHttpServer()).get('/api/health').expect(200);

        expect(response.body.status).toBe('ok');
    });
});
