import { Logger } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import { FileStorage, type StoredFile } from './file-storage.js';

export class SupabaseFileStorage extends FileStorage {
    private readonly logger = new Logger(SupabaseFileStorage.name);

    constructor(
        private readonly client: SupabaseClient,
        private readonly bucket: string
    ) {
        super();
    }

    async upload(path: string, content: Buffer, contentType: string): Promise<StoredFile> {
        const { error } = await this.client.storage.from(this.bucket).upload(path, content, {
            contentType,
            cacheControl: '31536000',
            upsert: false,
        });

        if (error) {
            throw new Error(`Supabase Storage upload failed for ${path}: ${error.message}`);
        }

        const { data } = this.client.storage.from(this.bucket).getPublicUrl(path);
        return { path, publicUrl: data.publicUrl };
    }

    pathFromPublicUrl(publicUrl: string): string | null {
        const prefix = this.client.storage.from(this.bucket).getPublicUrl('').data.publicUrl;
        return publicUrl.startsWith(prefix)
            ? decodeURIComponent(publicUrl.slice(prefix.length))
            : null;
    }

    async remove(path: string): Promise<void> {
        const { error } = await this.client.storage.from(this.bucket).remove([path]);

        if (error) {
            this.logger.warn(`Could not remove ${path} from Supabase Storage: ${error.message}`);
        }
    }
}
