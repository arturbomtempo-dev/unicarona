import type { PickedImage } from './users-api';

export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

const TYPE_BY_EXTENSION: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
};
const ACCEPTED_TYPES = new Set(Object.values(TYPE_BY_EXTENSION));

export interface ImageAsset {
    uri: string;
    mimeType?: string | null;
    fileName?: string | null;
    fileSize?: number | null;
}

export type AvatarResult = { ok: true; image: PickedImage } | { ok: false; message: string };

function extensionOf(value: string): string {
    return value.split('?')[0]!.split('.').pop()?.toLowerCase() ?? '';
}

export function toAvatarImage(asset: ImageAsset): AvatarResult {
    const extension = extensionOf(asset.fileName ?? asset.uri);
    const mimeType = asset.mimeType ?? TYPE_BY_EXTENSION[extension];

    if (!mimeType || !ACCEPTED_TYPES.has(mimeType)) {
        return { ok: false, message: 'Envie uma imagem JPG, PNG ou WebP.' };
    }
    if (asset.fileSize && asset.fileSize > AVATAR_MAX_BYTES) {
        return { ok: false, message: 'A foto de perfil deve ter no máximo 5 MB.' };
    }

    const fileExtension = Object.entries(TYPE_BY_EXTENSION).find(
        ([, type]) => type === mimeType
    )![0];
    return {
        ok: true,
        image: { uri: asset.uri, mimeType, fileName: asset.fileName ?? `avatar.${fileExtension}` },
    };
}
