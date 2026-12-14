import { BadGatewayException, Controller, Get, NotFoundException, Param } from '@nestjs/common';
import {
    ApiBadGatewayResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiParam,
    ApiTags,
} from '@nestjs/swagger';
import { ApiAuthenticated, ApiValidationError } from '../common/swagger/api-docs.decorators.js';
import { ErrorResponseDoc } from '../common/swagger/error-responses.js';
import {
    VALIDATION_ERROR_MESSAGE,
    ZodValidationPipe,
} from '../common/validation/zod-validation.pipe.js';
import { postalCodeParamsSchema, type PostalCodeParams } from './dto/postal-code.dto.js';
import { PostalCodeResponseDoc } from './dto/postal-code.docs.js';
import {
    PostalCodeGateway,
    PostalCodeLookupError,
    type PostalCodeAddress,
} from './postal-code-gateway.js';

export const POSTAL_CODE_NOT_FOUND_MESSAGE = 'CEP não encontrado.';
export const POSTAL_CODE_UNAVAILABLE_MESSAGE =
    'Não foi possível consultar o CEP agora. Preencha o endereço manualmente.';

@ApiTags('Postal codes')
@ApiAuthenticated()
@Controller('postal-codes')
export class PostalCodesController {
    constructor(private readonly gateway: PostalCodeGateway) {}

    @Get(':code')
    @ApiOperation({
        summary: 'Look up an address by postal code',
        description:
            'Returns the street, neighborhood, city and state of the postal code so forms can ' +
            'fill in the address automatically. Accepts the postal code with or without a ' +
            'hyphen. General city postal codes come back with empty street and neighborhood. The ' +
            'lookup uses a free public service (ViaCEP); if it is down, the client should let ' +
            'the user fill in the address manually.',
    })
    @ApiParam({ name: 'code', description: '8-digit postal code.', example: '30535-901' })
    @ApiOkResponse({ description: 'Address of the postal code.', type: PostalCodeResponseDoc })
    @ApiValidationError({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors: [{ field: 'code', message: 'CEP inválido.' }],
    })
    @ApiNotFoundResponse({
        description: 'The postal code does not exist.',
        type: ErrorResponseDoc,
        example: { statusCode: 404, error: 'Not Found', message: POSTAL_CODE_NOT_FOUND_MESSAGE },
    })
    @ApiBadGatewayResponse({
        description: 'The postal code service did not respond.',
        type: ErrorResponseDoc,
        example: {
            statusCode: 502,
            error: 'Bad Gateway',
            message: POSTAL_CODE_UNAVAILABLE_MESSAGE,
        },
    })
    async find(
        @Param(new ZodValidationPipe(postalCodeParamsSchema)) params: PostalCodeParams
    ): Promise<PostalCodeAddress> {
        const address = await this.gateway.find(params.code).catch((error: unknown) => {
            if (error instanceof PostalCodeLookupError) {
                throw new BadGatewayException(POSTAL_CODE_UNAVAILABLE_MESSAGE);
            }
            throw error;
        });

        if (!address) {
            throw new NotFoundException(POSTAL_CODE_NOT_FOUND_MESSAGE);
        }
        return address;
    }
}
