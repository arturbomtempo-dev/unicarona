import {
    BadRequestException,
    Injectable,
    PayloadTooLargeException,
    type CallHandler,
    type ExecutionContext,
    type NestInterceptor,
} from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface.js';
import { catchError, throwError, type Observable } from 'rxjs';
import { validationError } from '../common/validation/zod-validation.pipe.js';
import { AVATAR_MAX_UPLOAD_BYTES } from './avatar-processor.js';

export const AVATAR_FIELD = 'avatar';

const ACCEPTED_MIME_TYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/octet-stream',
]);
const MULTIPART_ERROR =
    /^(Too many|Field name|Field value|Unexpected field|Missing field name|Multipart|Malformed|Unexpected end)/;
const INVALID_TYPE_MESSAGE = 'Envie uma imagem JPG, PNG ou WebP válida.';

function multerCode(error: unknown): string | undefined {
    if (error instanceof Error && error.name === 'MulterError') {
        return (error as Error & { code?: string }).code;
    }
    return undefined;
}

export const avatarUploadOptions: MulterOptions = {
    limits: {
        fileSize: AVATAR_MAX_UPLOAD_BYTES,
        files: 1,
        fields: 10,
        fieldSize: 1024,
        parts: 11,
    },
    fileFilter: (_request, file, accept) => {
        if (ACCEPTED_MIME_TYPES.has(file.mimetype)) {
            accept(null, true);
        } else {
            accept(
                validationError([{ field: AVATAR_FIELD, message: INVALID_TYPE_MESSAGE }]),
                false
            );
        }
    },
};

@Injectable()
export class AvatarUploadErrorsInterceptor implements NestInterceptor {
    intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
        return next
            .handle()
            .pipe(catchError((error: unknown) => throwError(() => this.translate(error))));
    }

    private translate(error: unknown): unknown {
        if (error instanceof PayloadTooLargeException || multerCode(error) === 'LIMIT_FILE_SIZE') {
            const limitMb = AVATAR_MAX_UPLOAD_BYTES / (1024 * 1024);
            return new PayloadTooLargeException(
                `A foto de perfil deve ter no máximo ${limitMb} MB.`
            );
        }

        if (
            multerCode(error) !== undefined ||
            (error instanceof BadRequestException && MULTIPART_ERROR.test(error.message))
        ) {
            return new BadRequestException(
                'Formulário inválido. Envie os campos do cadastro e, opcionalmente, uma única foto no campo avatar.'
            );
        }

        return error;
    }
}
