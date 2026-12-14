import { BadRequestException, Injectable, type PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';

export const VALIDATION_ERROR_MESSAGE = 'Dados inválidos.';

export interface FieldError {
    field: string;
    message: string;
}

export function validationError(errors: FieldError[]): BadRequestException {
    return new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors,
    });
}

@Injectable()
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
    constructor(private readonly schema: ZodType<T>) {}

    transform(value: unknown): T {
        const result = this.schema.safeParse(value ?? {});

        if (!result.success) {
            throw validationError(
                result.error.issues.map((issue) => ({
                    field: issue.path.join('.'),
                    message: issue.message,
                }))
            );
        }

        return result.data;
    }
}
