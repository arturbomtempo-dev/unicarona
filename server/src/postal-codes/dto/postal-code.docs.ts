import { ApiProperty, ApiSchema } from '@nestjs/swagger';

@ApiSchema({
    name: 'PostalCodeResponse',
    description: 'Address matching a postal code (CEP).',
})
export class PostalCodeResponseDoc {
    @ApiProperty({ description: '8-digit postal code, without mask.', example: '30535901' })
    postalCode: string;

    @ApiProperty({
        description: 'Street. Empty for general city postal codes, which have no street.',
        example: 'Avenida Dom José Gaspar',
    })
    address: string;

    @ApiProperty({
        description: 'Neighborhood. Empty for general city postal codes.',
        example: 'Coração Eucarístico',
    })
    province: string;

    @ApiProperty({ description: 'City.', example: 'Belo Horizonte' })
    city: string;

    @ApiProperty({ description: 'State abbreviation.', example: 'MG' })
    state: string;
}
