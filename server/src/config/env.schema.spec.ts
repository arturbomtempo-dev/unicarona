import { validateEnv } from './env.schema.js';

const serviceAccount = {
    type: 'service_account',
    project_id: 'unicarona-test',
    client_email: 'firebase-adminsdk@unicarona-test.iam.gserviceaccount.com',
    private_key: '-----BEGIN PRIVATE KEY-----\nfake\n-----END PRIVATE KEY-----\n',
};

const base64Json = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64');

const JWT_SECRET = 'a'.repeat(32);
const DATABASE_URL = 'postgresql://postgres.ref:secret-password@pooler.supabase.com:5432/postgres';

const required = {
    DATABASE_URL,
    FIREBASE_SERVICE_ACCOUNT_BASE64: base64Json(serviceAccount),
    SUPABASE_URL: 'https://ref.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
    JWT_SECRET,
};

const emptyOptionals = {
    CORS_ORIGINS: '',
    SUPABASE_PUBLISHABLE_KEY: '',
    WEB_PROXY_SECRET: '',
    SWAGGER_ENABLED: '',
    ASAAS_API_KEY: '',
    ASAAS_WEBHOOK_TOKEN: '',
    LOCATIONIQ_API_KEY: '',
    AMQP_URL: '',
};

function failureOf(config: Record<string, unknown>): string {
    try {
        validateEnv(config);
    } catch (error) {
        return (error as Error).message;
    }
    throw new Error('expected the configuration to be rejected');
}

describe('validateEnv', () => {
    it('accepts only the required values and fills in the defaults', () => {
        expect(validateEnv(required)).toEqual({
            ...required,
            FIREBASE_SERVICE_ACCOUNT_BASE64: {
                project_id: serviceAccount.project_id,
                client_email: serviceAccount.client_email,
                private_key: serviceAccount.private_key,
            },
            NODE_ENV: 'development',
            PORT: 8000,
            CORS_ORIGINS: '',
            SUPABASE_STORAGE_BUCKET: 'avatars',
            ASAAS_API_URL: 'https://api-sandbox.asaas.com/v3',
            ASAAS_PIX_FEE_CENTS: 99,
            WALLET_ONBOARDING_SECONDS: 45,
        });
    });

    it('treats the empty optional values of .env.example as not set', () => {
        const env = validateEnv({ ...required, ...emptyOptionals });

        expect(env.SUPABASE_PUBLISHABLE_KEY).toBeUndefined();
        expect(env.WEB_PROXY_SECRET).toBeUndefined();
        expect(env.SWAGGER_ENABLED).toBeUndefined();
        expect(env.ASAAS_API_KEY).toBeUndefined();
        expect(env.ASAAS_WEBHOOK_TOKEN).toBeUndefined();
        expect(env.LOCATIONIQ_API_KEY).toBeUndefined();
        expect(env.AMQP_URL).toBeUndefined();
        expect(env.CORS_ORIGINS).toBe('');
    });

    it('reads the numbers that come as text from the environment', () => {
        const env = validateEnv({
            ...required,
            PORT: '10000',
            ASAAS_PIX_FEE_CENTS: '0',
            WALLET_ONBOARDING_SECONDS: '300',
        });

        expect(env.PORT).toBe(10000);
        expect(env.ASAAS_PIX_FEE_CENTS).toBe(0);
        expect(env.WALLET_ONBOARDING_SECONDS).toBe(300);
    });

    it('keeps the configured services and drops variables it does not know', () => {
        const env = validateEnv({
            ...required,
            NODE_ENV: 'production',
            SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_key',
            ASAAS_API_KEY: '$aact_sandbox_key',
            ASAAS_WEBHOOK_TOKEN: 'webhook-token-123',
            LOCATIONIQ_API_KEY: 'pk.locationiq',
            AMQP_URL: 'amqps://user:pass@jackal.rmq.cloudamqp.com/vhost',
            WEB_PROXY_SECRET: 'p'.repeat(32),
            PATH: '/usr/bin',
        });

        expect(env).toMatchObject({
            NODE_ENV: 'production',
            SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_key',
            ASAAS_API_KEY: '$aact_sandbox_key',
            ASAAS_WEBHOOK_TOKEN: 'webhook-token-123',
            LOCATIONIQ_API_KEY: 'pk.locationiq',
            AMQP_URL: 'amqps://user:pass@jackal.rmq.cloudamqp.com/vhost',
            WEB_PROXY_SECRET: 'p'.repeat(32),
        });
        expect(env).not.toHaveProperty('PATH');
    });

    it.each([
        ['true', true],
        ['false', false],
    ])('turns SWAGGER_ENABLED=%s into %s', (value, expected) => {
        expect(validateEnv({ ...required, SWAGGER_ENABLED: value }).SWAGGER_ENABLED).toBe(expected);
    });

    it('accepts a local RabbitMQ without TLS', () => {
        expect(validateEnv({ ...required, AMQP_URL: 'amqp://localhost:5672' }).AMQP_URL).toBe(
            'amqp://localhost:5672'
        );
    });

    describe('invalid configuration', () => {
        it('lists every missing required value at once, with where to find it', () => {
            const message = failureOf({});

            expect(message.split('\n')).toEqual([
                'Invalid environment configuration. Fix the .env file:',
                '  - DATABASE_URL: required: copy it from Supabase at Connect > Session pooler',
                '  - FIREBASE_SERVICE_ACCOUNT_BASE64: required: Firebase service account JSON encoded in base64',
                '  - SUPABASE_URL: required: copy it from Supabase at Project Settings > Data API > Project URL',
                '  - SUPABASE_SERVICE_ROLE_KEY: required: copy the service_role secret from Supabase at Project Settings > API Keys',
                '  - JWT_SECRET: required: generate one with `openssl rand -base64 48`',
            ]);
        });

        it.each([
            [
                'a database that is not Postgres',
                { DATABASE_URL: 'mysql://root:secret-password@localhost/db' },
                'DATABASE_URL: must start with postgresql:// or postgres://',
            ],
            [
                'a Firebase account that is not base64 JSON',
                { FIREBASE_SERVICE_ACCOUNT_BASE64: 'not-base64-json' },
                'FIREBASE_SERVICE_ACCOUNT_BASE64: not a valid base64-encoded JSON',
            ],
            [
                'a Firebase account without the private key',
                {
                    FIREBASE_SERVICE_ACCOUNT_BASE64: base64Json({
                        project_id: 'unicarona-test',
                        client_email: 'firebase@unicarona-test.iam.gserviceaccount.com',
                    }),
                },
                'FIREBASE_SERVICE_ACCOUNT_BASE64: JSON is missing project_id, client_email or private_key',
            ],
            [
                'a Supabase URL that is not a URL',
                { SUPABASE_URL: 'ref.supabase.co' },
                'SUPABASE_URL:',
            ],
            [
                'an empty Supabase service key',
                { SUPABASE_SERVICE_ROLE_KEY: '' },
                'SUPABASE_SERVICE_ROLE_KEY: must not be empty',
            ],
            [
                'a JWT secret shorter than 32 characters',
                { JWT_SECRET: 'short-jwt-secret' },
                'JWT_SECRET: must have at least 32 characters (generate with `openssl rand -base64 48`)',
            ],
            [
                'a proxy secret shorter than 32 characters',
                { WEB_PROXY_SECRET: 'short-proxy-secret' },
                'WEB_PROXY_SECRET: must have at least 32 characters (generate with `openssl rand -base64 48`)',
            ],
            [
                'a webhook token shorter than 16 characters',
                { ASAAS_WEBHOOK_TOKEN: 'short' },
                'ASAAS_WEBHOOK_TOKEN: must have at least 16 characters',
            ],
            [
                'a broker URL that is not AMQP',
                { AMQP_URL: 'https://jackal.rmq.cloudamqp.com' },
                'AMQP_URL: must start with amqps:// or amqp://',
            ],
            [
                'SWAGGER_ENABLED other than true or false',
                { SWAGGER_ENABLED: 'yes' },
                'SWAGGER_ENABLED: must be true or false',
            ],
            ['an unknown environment', { NODE_ENV: 'staging' }, 'NODE_ENV:'],
            ['a port that is not a number', { PORT: 'http' }, 'PORT:'],
            ['port zero', { PORT: '0' }, 'PORT:'],
            ['a PIX fee above R$ 5,00', { ASAAS_PIX_FEE_CENTS: '501' }, 'ASAAS_PIX_FEE_CENTS:'],
            ['a negative PIX fee', { ASAAS_PIX_FEE_CENTS: '-1' }, 'ASAAS_PIX_FEE_CENTS:'],
            [
                'a wallet signup shorter than 5 seconds',
                { WALLET_ONBOARDING_SECONDS: '4' },
                'WALLET_ONBOARDING_SECONDS:',
            ],
            [
                'a wallet signup longer than 5 minutes',
                { WALLET_ONBOARDING_SECONDS: '301' },
                'WALLET_ONBOARDING_SECONDS:',
            ],
            ['an Asaas URL that is not a URL', { ASAAS_API_URL: 'sandbox' }, 'ASAAS_API_URL:'],
        ])('refuses %s', (_, override, expected) => {
            const message = failureOf({ ...required, ...override });

            expect(message).toContain(`  - ${expected}`);
            expect(message.split('\n')).toHaveLength(2);
        });

        it('never repeats the values it refuses, so no secret reaches the logs', () => {
            const message = failureOf({
                ...required,
                DATABASE_URL: 'mysql://root:secret-password@localhost/db',
                JWT_SECRET: 'short-jwt-secret',
                WEB_PROXY_SECRET: 'short-proxy-secret',
                ASAAS_WEBHOOK_TOKEN: 'short',
                AMQP_URL: 'https://user:amqp-password@broker',
            });

            for (const secret of [
                'secret-password',
                'short-jwt-secret',
                'short-proxy-secret',
                'amqp-password',
            ]) {
                expect(message).not.toContain(secret);
            }
        });
    });
});
