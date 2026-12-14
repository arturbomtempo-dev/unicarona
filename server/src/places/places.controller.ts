import {
    BadGatewayException,
    Controller,
    Get,
    Query,
    ServiceUnavailableException,
} from '@nestjs/common';
import {
    ApiBadGatewayResponse,
    ApiOkResponse,
    ApiOperation,
    ApiQuery,
    ApiServiceUnavailableResponse,
    ApiTags,
} from '@nestjs/swagger';
import { ApiAuthenticated, ApiValidationError } from '../common/swagger/api-docs.decorators.js';
import { ErrorResponseDoc } from '../common/swagger/error-responses.js';
import {
    VALIDATION_ERROR_MESSAGE,
    ZodValidationPipe,
} from '../common/validation/zod-validation.pipe.js';
import { PlaceSuggestionDoc } from './dto/places.docs.js';
import {
    autocompleteQuerySchema,
    MAX_QUERY_LENGTH,
    MIN_QUERY_LENGTH,
    type AutocompleteQuery,
} from './dto/places.dto.js';
import {
    PlacesLookupError,
    PlacesNotConfiguredError,
    type PlaceSuggestion,
} from './places-gateway.js';
import { PlacesService } from './places.service.js';

export const PLACES_UNAVAILABLE_MESSAGE = 'A busca de endereço está indisponível no momento.';
export const PLACES_FAILURE_MESSAGE =
    'Não foi possível buscar o endereço agora. Tente novamente em instantes.';

@ApiTags('Addresses')
@ApiAuthenticated()
@Controller('places')
export class PlacesController {
    constructor(private readonly placesService: PlacesService) {}

    @Get('autocomplete')
    @ApiOperation({
        summary: 'Suggest addresses',
        description:
            'Returns up to 5 address suggestions in Greater Belo Horizonte (BH, Contagem, Betim, ' +
            'Nova Lima, Sabará and surroundings) for the typed text, with the coordinates of ' +
            'each one. Used in the origin and destination fields of the ride. The lookup uses ' +
            'LocationIQ on the server. Places with the same name less than 300 m apart appear ' +
            'only once, and repeated searches come from a 24-hour cache. The free plan accepts ' +
            'only a few searches per second: the client should wait for the user to stop typing ' +
            'before calling. With no result, the list is empty.',
    })
    @ApiQuery({
        name: 'q',
        description: `Typed text, from ${MIN_QUERY_LENGTH} to ${MAX_QUERY_LENGTH} characters.`,
        example: 'PUC Minas Coração Eucarístico',
    })
    @ApiOkResponse({ description: 'Suggestions found.', type: [PlaceSuggestionDoc] })
    @ApiValidationError({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors: [{ field: 'q', message: 'Digite pelo menos 3 letras do endereço.' }],
    })
    @ApiBadGatewayResponse({
        description: 'The maps service did not respond or refused the search.',
        type: ErrorResponseDoc,
        example: { statusCode: 502, error: 'Bad Gateway', message: PLACES_FAILURE_MESSAGE },
    })
    @ApiServiceUnavailableResponse({
        description: 'The LocationIQ key is not configured on the server.',
        type: ErrorResponseDoc,
        example: {
            statusCode: 503,
            error: 'Service Unavailable',
            message: PLACES_UNAVAILABLE_MESSAGE,
        },
    })
    autocomplete(
        @Query(new ZodValidationPipe(autocompleteQuerySchema)) query: AutocompleteQuery
    ): Promise<PlaceSuggestion[]> {
        return this.placesService.autocomplete(query.q).catch((error: unknown) => {
            if (error instanceof PlacesNotConfiguredError) {
                throw new ServiceUnavailableException(PLACES_UNAVAILABLE_MESSAGE);
            }
            if (error instanceof PlacesLookupError) {
                throw new BadGatewayException(PLACES_FAILURE_MESSAGE);
            }
            throw error;
        });
    }
}
