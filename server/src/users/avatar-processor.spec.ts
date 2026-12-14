import sharp from 'sharp';
import { AVATAR_SIZE_PX, AvatarProcessor, InvalidImageError } from './avatar-processor.js';

function image(format: 'png' | 'jpeg' | 'gif', width = 1200, height = 800): Promise<Buffer> {
    return sharp({ create: { width, height, channels: 3, background: '#7c3aed' } })
        .toFormat(format)
        .toBuffer();
}

describe('AvatarProcessor', () => {
    const processor = new AvatarProcessor();

    it.each(['png', 'jpeg'] as const)('turns a %s into a square webp', async (format) => {
        const output = await processor.process(await image(format));
        const metadata = await sharp(output).metadata();

        expect(metadata.format).toBe('webp');
        expect(metadata.width).toBe(AVATAR_SIZE_PX);
        expect(metadata.height).toBe(AVATAR_SIZE_PX);
    });

    it('drops EXIF metadata such as the GPS location of the photo', async () => {
        const withExif = await sharp(await image('jpeg'))
            .withExif({ IFD0: { Copyright: 'secret' } })
            .toBuffer();

        const metadata = await sharp(await processor.process(withExif)).metadata();

        expect(metadata.exif).toBeUndefined();
    });

    it('rejects a format outside JPG, PNG and WebP', async () => {
        await expect(processor.process(await image('gif'))).rejects.toBeInstanceOf(
            InvalidImageError
        );
    });

    it('rejects bytes that are not an image, whatever the declared type', async () => {
        await expect(
            processor.process(Buffer.from('%PDF-1.7 not an image'))
        ).rejects.toBeInstanceOf(InvalidImageError);
    });
});
