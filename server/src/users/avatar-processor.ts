import { Injectable } from '@nestjs/common';
import sharp from 'sharp';

export const AVATAR_MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const AVATAR_SIZE_PX = 512;
export const AVATAR_CONTENT_TYPE = 'image/webp';

const ACCEPTED_FORMATS = new Set(['jpeg', 'png', 'webp']);
const MAX_INPUT_PIXELS = 40_000_000;

export class InvalidImageError extends Error {}

@Injectable()
export class AvatarProcessor {
    async process(input: Buffer): Promise<Buffer> {
        const metadata = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
            .metadata()
            .catch(() => {
                throw new InvalidImageError('Unreadable image');
            });

        if (!metadata.format || !ACCEPTED_FORMATS.has(metadata.format)) {
            throw new InvalidImageError(`Unsupported image format: ${metadata.format}`);
        }

        return sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
            .rotate()
            .resize(AVATAR_SIZE_PX, AVATAR_SIZE_PX, { fit: 'cover', position: 'attention' })
            .webp({ quality: 82 })
            .toBuffer();
    }
}
