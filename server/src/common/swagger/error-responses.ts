import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { VALIDATION_ERROR_MESSAGE } from '../validation/zod-validation.pipe.js';

@ApiSchema({ name: 'FieldError', description: 'Error for a specific field.' })
export class FieldErrorDoc {
    @ApiProperty({ description: 'Field with a problem.', example: 'email' })
    field: string;

    @ApiProperty({
        description: 'Message in Portuguese, ready to display next to the field.',
        example: 'E-mail institucional inválido.',
    })
    message: string;
}

@ApiSchema({ name: 'ErrorResponse', description: 'Standard API error format.' })
export class ErrorResponseDoc {
    @ApiProperty({ description: 'HTTP status code of the response.', example: 401 })
    statusCode: number;

    @ApiProperty({ description: 'Standard HTTP status name.', example: 'Unauthorized' })
    error: string;

    @ApiProperty({
        description: 'Message in Portuguese, ready to display to the user.',
        example: 'Faça login para continuar.',
    })
    message: string;
}

@ApiSchema({
    name: 'ValidationErrorResponse',
    description: '400 error with the list of invalid fields.',
})
export class ValidationErrorResponseDoc extends ErrorResponseDoc {
    @ApiProperty({ example: 400 })
    declare statusCode: number;

    @ApiProperty({ example: 'Bad Request' })
    declare error: string;

    @ApiProperty({ example: VALIDATION_ERROR_MESSAGE })
    declare message: string;

    @ApiProperty({
        description: 'All invalid fields at once, in the order they were validated.',
        type: [FieldErrorDoc],
    })
    errors: FieldErrorDoc[];
}
