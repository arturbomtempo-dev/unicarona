import { ApiProperty, ApiPropertyOptional, ApiSchema } from '@nestjs/swagger';

const NAME_RULES =
    'First and last name, 5 to 120 characters, letters, spaces, apostrophe, hyphen and period only (as in "Jr."). Extra spaces are removed.';
const CPF_RULES =
    'CPF with 11 digits and valid check digits, with or without dots and dash. Required to generate the PIX payment for the ride. Stored as digits only and must be unique.';

const PHONE_RULES =
    'Brazilian mobile phone with a valid area code, starting with 9. Accepts any mask (`(31) 99999-9999`, `31999999999`, `+55 31 99999-9999`) and is stored with area code and number only (`31999999999`).';
const UNIVERSITY_RULES = 'University name, 2 to 120 characters.';
const PASSWORD_RULES =
    'From 8 to 72 bytes, with at least one letter, one number and one special character, with no leading or trailing space. Stored as a bcrypt hash, never as plain text.';
const AVATAR_RULES =
    'Profile photo in JPG, PNG or WebP, up to 5 MB. It is validated by content (not by extension), cropped to 512 x 512, converted to WebP and stored without metadata (EXIF, GPS).';

@ApiSchema({ name: 'CreateUserRequest', description: 'Sign-up data.' })
export class CreateUserBodyDoc {
    @ApiProperty({
        description: NAME_RULES,
        example: 'Bruno Andrade',
        minLength: 5,
        maxLength: 120,
    })
    name: string;

    @ApiProperty({
        description:
            'Academic email whose domain ends in `.edu.br`. It is stored in lowercase and must ' +
            'be unique.',
        example: 'bruno.andrade@pucminas.edu.br',
        format: 'email',
        maxLength: 254,
    })
    email: string;

    @ApiProperty({ description: PHONE_RULES, example: '(31) 99999-9999' })
    phone: string;

    @ApiProperty({ description: CPF_RULES, example: '529.982.247-25' })
    cpf: string;

    @ApiProperty({
        description: UNIVERSITY_RULES,
        example: 'PUC Minas Coração Eucarístico',
        minLength: 2,
        maxLength: 120,
    })
    university: string;

    @ApiProperty({
        description: PASSWORD_RULES,
        example: 'Carona@2026',
        format: 'password',
        minLength: 8,
    })
    password: string;

    @ApiPropertyOptional({
        description: `Opcional. ${AVATAR_RULES}`,
        type: 'string',
        format: 'binary',
    })
    avatar?: unknown;
}

@ApiSchema({
    name: 'UpdateUserRequest',
    description:
        'Data to update the profile. All optional; changing the password requires the current ' +
        'password.',
})
export class UpdateUserBodyDoc {
    @ApiPropertyOptional({
        description: NAME_RULES,
        example: 'Bruno Andrade Silva',
        minLength: 5,
        maxLength: 120,
    })
    name?: string;

    @ApiPropertyOptional({
        description:
            'New academic email, with the same rules as sign-up (`.edu.br` domain, unique). It ' +
            'becomes the login email.',
        example: 'bruno.andrade@ufmg.edu.br',
        format: 'email',
        maxLength: 254,
    })
    email?: string;

    @ApiPropertyOptional({ description: PHONE_RULES, example: '(31) 98888-7777' })
    phone?: string;

    @ApiPropertyOptional({ description: CPF_RULES, example: '529.982.247-25' })
    cpf?: string;

    @ApiPropertyOptional({
        description: UNIVERSITY_RULES,
        example: 'UFMG',
        minLength: 2,
        maxLength: 120,
    })
    university?: string;

    @ApiPropertyOptional({
        description:
            `New password. ${PASSWORD_RULES} It must be different from the current one and ` +
            'requires `currentPassword`.',
        example: 'NovaSenha#2026',
        format: 'password',
        minLength: 8,
    })
    password?: string;

    @ApiPropertyOptional({
        description:
            'Current password. Required only to change `password`; a wrong value responds `400` ' +
            'on this field (and not `401`, so the app does not confuse it with an expired ' +
            'session).',
        example: 'Carona@2026',
        format: 'password',
    })
    currentPassword?: string;

    @ApiPropertyOptional({
        description: `New photo. ${AVATAR_RULES} The previous photo is deleted.`,
        type: 'string',
        format: 'binary',
    })
    avatar?: unknown;

    @ApiPropertyOptional({
        description: '`true` removes the current photo. It cannot be sent together with `avatar`.',
        type: 'boolean',
        example: false,
    })
    removeAvatar?: boolean;

    @ApiPropertyOptional({
        description:
            'Profile perspective: `true` for driver (offers rides) and `false` for passenger.',
        type: 'boolean',
        example: true,
    })
    offersRides?: boolean;
}

@ApiSchema({ name: 'User', description: 'User, without the password.' })
export class UserResponseDoc {
    @ApiProperty({
        description: 'User identifier.',
        format: 'uuid',
        example: '67fdf23b-7792-492d-a1ef-ed1733bce087',
    })
    id: string;

    @ApiProperty({ description: 'Full name.', example: 'Bruno Andrade' })
    name: string;

    @ApiProperty({
        description: 'Academic email, in lowercase.',
        example: 'bruno.andrade@pucminas.edu.br',
    })
    email: string;

    @ApiProperty({
        description: 'Mobile phone with area code, 11 digits only.',
        example: '31999999999',
    })
    phone: string;

    @ApiProperty({
        description:
            'CPF, 11 digits only. It is `null` on old accounts that have not provided the CPF ' +
            'yet.',
        nullable: true,
        example: '52998224725',
    })
    cpf: string | null;

    @ApiProperty({
        description: 'University provided by the student.',
        example: 'PUC Minas Coração Eucarístico',
    })
    university: string;

    @ApiProperty({
        description: 'Public URL of the profile photo (WebP 512 x 512) or `null` without a photo.',
        type: 'string',
        nullable: true,
        example:
            'https://xeogfnellnnmkuvyglff.supabase.co/storage/v1/object/public/avatars/users/67fdf23b-7792-492d-a1ef-ed1733bce087/3f1c9a2e-5b7d-4c1a-9e8f-1a2b3c4d5e6f.webp',
    })
    avatarUrl: string | null;

    @ApiProperty({
        description: 'Account status.',
        enum: ['active', 'inactive', 'deleted'],
        example: 'active',
    })
    status: string;

    @ApiProperty({
        description:
            'Whether the student is in driver mode (offers rides). Every account can take rides.',
        example: false,
    })
    offersRides: boolean;

    @ApiProperty({
        description: 'Sign-up date (ISO 8601, UTC).',
        format: 'date-time',
        example: '2026-09-24T23:57:52.357Z',
    })
    createdAt: string;
}
