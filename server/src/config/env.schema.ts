import { z } from 'zod';

const serviceAccountSchema = z.object({
    project_id: z.string().min(1),
    client_email: z.string().min(1),
    private_key: z.string().min(1),
});

export type ServiceAccount = z.infer<typeof serviceAccountSchema>;

const firebaseServiceAccount = z
    .string({ error: 'required: Firebase service account JSON encoded in base64' })
    .transform((value, ctx) => {
        let parsed: unknown;

        try {
            parsed = JSON.parse(Buffer.from(value, 'base64').toString('utf8'));
        } catch {
            ctx.addIssue('not a valid base64-encoded JSON');
            return z.NEVER;
        }

        const result = serviceAccountSchema.safeParse(parsed);

        if (!result.success) {
            ctx.addIssue('JSON is missing project_id, client_email or private_key');
            return z.NEVER;
        }

        return result.data;
    });

const optionalEnv = <T extends z.ZodType>(schema: T) =>
    z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

export const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(8000),
    CORS_ORIGINS: z.string().default(''),
    DATABASE_URL: z
        .string({
            error: 'required: copy it from Supabase at Connect > Session pooler',
        })
        .startsWith('postgres', 'must start with postgresql:// or postgres://'),
    FIREBASE_SERVICE_ACCOUNT_BASE64: firebaseServiceAccount,
    SUPABASE_URL: z.url({
        error: 'required: copy it from Supabase at Project Settings > Data API > Project URL',
    }),
    SUPABASE_SERVICE_ROLE_KEY: z
        .string({
            error: 'required: copy the service_role secret from Supabase at Project Settings > API Keys',
        })
        .min(1, 'must not be empty'),
    SUPABASE_STORAGE_BUCKET: z.string().min(1).default('avatars'),
    SUPABASE_PUBLISHABLE_KEY: optionalEnv(z.string().min(1)),
    SWAGGER_ENABLED: optionalEnv(
        z
            .enum(['true', 'false'], { error: 'must be true or false' })
            .transform((value) => value === 'true')
    ),
    JWT_SECRET: z
        .string({ error: 'required: generate one with `openssl rand -base64 48`' })
        .min(32, 'must have at least 32 characters (generate with `openssl rand -base64 48`)'),
    ASAAS_API_KEY: optionalEnv(z.string().min(1)),
    ASAAS_API_URL: z.url().default('https://api-sandbox.asaas.com/v3'),
    ASAAS_WEBHOOK_TOKEN: optionalEnv(z.string().min(16, 'must have at least 16 characters')),
    ASAAS_PIX_FEE_CENTS: z.coerce.number().int().min(0).max(500).default(99),
    WALLET_ONBOARDING_SECONDS: z.coerce.number().int().min(5).max(300).default(45),
    LOCATIONIQ_API_KEY: optionalEnv(z.string().min(1)),
    AMQP_URL: optionalEnv(z.string().regex(/^amqps?:\/\//, 'must start with amqps:// or amqp://')),
    WEB_PROXY_SECRET: optionalEnv(
        z
            .string()
            .min(32, 'must have at least 32 characters (generate with `openssl rand -base64 48`)')
    ),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
    const result = envSchema.safeParse(config);

    if (!result.success) {
        const problems = result.error.issues
            .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
            .join('\n');

        throw new Error(`Invalid environment configuration. Fix the .env file:\n${problems}`);
    }

    return result.data;
}
