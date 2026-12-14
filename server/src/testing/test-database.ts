import { PGlite } from '@electric-sql/pglite';
import { postgis } from '@electric-sql/pglite-postgis';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import type { Database } from '../database/database.module.js';
import * as schema from '../database/schema.js';
import { FileStorage, type StoredFile } from '../storage/file-storage.js';

const SUPABASE_STUB = `
    CREATE SCHEMA extensions;
    SET search_path TO "$user", public, extensions;
    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets (
        id text PRIMARY KEY,
        name text NOT NULL,
        public boolean,
        file_size_limit bigint,
        allowed_mime_types text[]
    );
`;

export interface TestDatabase {
    client: PGlite;
    db: Database;
}

export async function createTestDatabase(): Promise<TestDatabase> {
    const client = new PGlite({ extensions: { postgis } });
    await client.exec(SUPABASE_STUB);
    const pglite = drizzle(client, { schema, casing: 'snake_case' });
    await migrate(pglite, { migrationsFolder: 'drizzle' });
    return { client, db: pglite as unknown as Database };
}

export class InMemoryFileStorage extends FileStorage {
    readonly files = new Map<string, { content: Buffer; contentType: string }>();

    async upload(path: string, content: Buffer, contentType: string): Promise<StoredFile> {
        this.files.set(path, { content, contentType });
        return { path, publicUrl: `https://storage.test/avatars/${path}` };
    }

    async remove(path: string): Promise<void> {
        this.files.delete(path);
    }

    pathFromPublicUrl(publicUrl: string): string | null {
        const prefix = 'https://storage.test/avatars/';
        return publicUrl.startsWith(prefix) ? publicUrl.slice(prefix.length) : null;
    }
}
