import { ApiProperty, ApiSchema } from '@nestjs/swagger';

@ApiSchema({
    name: 'PlaceSuggestion',
    description:
        'Address suggestion. Send the `label`, `latitude` and `longitude` of the suggestion ' +
        'chosen as origin or destination when publishing the ride.',
})
export class PlaceSuggestionDoc {
    @ApiProperty({
        description: 'Identifier of the suggestion in the maps service. Useful as a list key.',
        example: '320444194245',
    })
    id: string;

    @ApiProperty({
        description: 'Short name of the place, to display prominently.',
        example: 'PUC Minas Carreiras - Prédio 17',
    })
    label: string;

    @ApiProperty({
        description: 'Street, neighborhood and city, to tell apart places with the same name.',
        example: 'Avenida Dom José Gaspar, 500, Coração Eucarístico, Belo Horizonte',
    })
    description: string;

    @ApiProperty({ example: -19.9230977 })
    latitude: number;

    @ApiProperty({ example: -43.9933903 })
    longitude: number;
}
