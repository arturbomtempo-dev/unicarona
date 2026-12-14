import { ApiProperty, ApiPropertyOptional, ApiSchema } from '@nestjs/swagger';
import { UserResponseDoc } from '../../users/dto/user.docs.js';

@ApiSchema({ name: 'LoginRequest', description: 'Login credentials.' })
export class LoginBodyDoc {
    @ApiProperty({
        description: 'Registered academic email. Case and surrounding whitespace are ignored.',
        example: 'bruno.andrade@pucminas.edu.br',
        format: 'email',
    })
    email: string;

    @ApiProperty({ description: 'Account password.', example: 'Carona@2026', format: 'password' })
    password: string;
}

@ApiSchema({
    name: 'RefreshTokenRequest',
    description: 'Mobile refresh token. On web it is sent in the cookie.',
})
export class RefreshTokenBodyDoc {
    @ApiPropertyOptional({
        description:
            'Mobile only (with `X-Client: mobile`): the refresh token received on login or on ' +
            'the last refresh. On web it is sent in the `unicarona_refresh` cookie and this ' +
            'field is ignored.',
        example:
            '5b8f2c1e-3a4d-4e6f-9a1b-2c3d4e5f6a7b.Qm9hIHRlbnRhdGl2YSwgbWFzIGlzc28gbsOjbyDDqSB1bQ',
    })
    refreshToken?: string;
}

@ApiSchema({
    name: 'WebAuthResponse',
    description: 'Login and refresh response on web: the tokens are set in HttpOnly cookies.',
})
export class WebAuthResponseDoc {
    @ApiProperty({ description: 'Authenticated user.', type: UserResponseDoc })
    user: UserResponseDoc;

    @ApiProperty({
        description:
            'When the access token expires (ISO 8601). The tokens themselves are sent in the ' +
            'cookies.',
        format: 'date-time',
        example: '2026-09-25T01:09:02.408Z',
    })
    accessTokenExpiresAt: string;
}

@ApiSchema({
    name: 'MobileAuthResponse',
    description:
        'Login and refresh response on mobile (X-Client: mobile): the tokens are returned in the ' +
        'body.',
})
export class MobileAuthResponseDoc extends WebAuthResponseDoc {
    @ApiProperty({
        description: 'Token type for the `Authorization` header.',
        enum: ['Bearer'],
        example: 'Bearer',
    })
    tokenType: 'Bearer';

    @ApiProperty({
        description: '1-hour JWT. Send it as `Authorization: Bearer <token>`.',
        example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2N2ZkZjIzYiJ9.assinatura',
    })
    accessToken: string;

    @ApiProperty({
        description:
            '30-day token for `POST /api/auth/refresh`. Store it in `expo-secure-store`; it ' +
            'changes on every refresh.',
        example:
            '5b8f2c1e-3a4d-4e6f-9a1b-2c3d4e5f6a7b.Qm9hIHRlbnRhdGl2YSwgbWFzIGlzc28gbsOjbyDDqSB1bQ',
    })
    refreshToken: string;

    @ApiProperty({
        description: 'When the refresh token expires (ISO 8601).',
        format: 'date-time',
        example: '2026-10-24T23:54:02.408Z',
    })
    refreshTokenExpiresAt: string;
}
