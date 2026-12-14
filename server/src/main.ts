import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { readFileSync } from 'node:fs';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { SWAGGER_PATH, setupSwagger } from './common/swagger/swagger.setup.js';
import type { Env } from './config/env.schema.js';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);
    const config = app.get(ConfigService<Env, true>);

    const isProduction = config.get('NODE_ENV', { infer: true }) === 'production';

    configureApp(app, {
        isProduction,
        corsOrigins: config.get('CORS_ORIGINS', { infer: true }),
        webProxySecret: config.get('WEB_PROXY_SECRET', { infer: true }),
    });

    const swaggerEnabled = config.get('SWAGGER_ENABLED', { infer: true }) ?? !isProduction;

    if (swaggerEnabled) {
        const { version } = JSON.parse(
            readFileSync(new URL('../package.json', import.meta.url), 'utf8')
        ) as { version: string };
        setupSwagger(app, version);
    }

    app.enableShutdownHooks();

    const port = config.get('PORT', { infer: true });
    await app.listen(port);

    const logger = new Logger('Bootstrap');
    logger.log(`API available at http://localhost:${port}/api`);

    if (swaggerEnabled) {
        logger.log(`Swagger available at http://localhost:${port}/api/${SWAGGER_PATH}`);
    }
}

await bootstrap();
