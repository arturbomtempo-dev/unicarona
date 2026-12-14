import { ApiProperty, ApiPropertyOptional, ApiSchema } from '@nestjs/swagger';

@ApiSchema({
    name: 'CreateWalletRequest',
    description:
        'Data to open the payout wallet. Name, email, phone and CPF come from the logged-in ' +
        "user's profile.",
})
export class CreateWalletBodyDoc {
    @ApiProperty({
        description: 'Birth date in the format `YYYY-MM-DD`. Must be 18 or older.',
        format: 'date',
        example: '2000-05-10',
    })
    birthDate: string;

    @ApiProperty({
        description: '8-digit postal code (CEP), with or without a hyphen.',
        example: '30535-901',
    })
    postalCode: string;

    @ApiProperty({
        description: 'Street, from 3 to 120 characters.',
        example: 'Avenida Dom José Gaspar',
        minLength: 3,
        maxLength: 120,
    })
    address: string;

    @ApiProperty({
        description: 'Address number, up to 20 characters.',
        example: '500',
        maxLength: 20,
    })
    addressNumber: string;

    @ApiPropertyOptional({
        description: 'Address complement, up to 80 characters. Empty is ignored.',
        example: 'Bloco A',
        maxLength: 80,
    })
    complement?: string;

    @ApiProperty({
        description: 'Neighborhood, from 2 to 80 characters.',
        example: 'Coração Eucarístico',
        minLength: 2,
        maxLength: 80,
    })
    province: string;
}

@ApiSchema({
    name: 'WalletStep',
    description: 'A step of the wallet onboarding progress.',
})
export class WalletStepDoc {
    @ApiProperty({
        description:
            'Step: data submitted, activation email, Asaas access, documents sent on the Asaas ' +
            'website and wallet release.',
        enum: ['data_sent', 'activation_email', 'asaas_access', 'documents', 'release'],
        example: 'activation_email',
    })
    key: string;

    @ApiProperty({
        description: 'Status of the step.',
        enum: ['pending', 'in_progress', 'done'],
        example: 'in_progress',
    })
    state: string;
}

@ApiSchema({ name: 'WalletResponse', description: 'Driver payout wallet.' })
export class WalletResponseDoc {
    @ApiProperty({ description: 'Wallet identifier.', format: 'uuid' })
    id: string;

    @ApiProperty({
        description:
            '`in_progress` while the simulated onboarding follows the activation on Asaas; ' +
            '`active` when the wallet is released to receive.',
        enum: ['in_progress', 'active'],
        example: 'in_progress',
    })
    status: string;

    @ApiProperty({
        description: 'Identifier (walletId) of the subaccount on Asaas.',
        example: '4f1c2b3a-9d8e-4c7b-a6f5-0123456789ab',
    })
    asaasWalletId: string;

    @ApiProperty({
        description: 'Onboarding steps, in the order they happen.',
        type: [WalletStepDoc],
    })
    steps: WalletStepDoc[];

    @ApiProperty({
        description: 'Seconds left until the wallet is released. `null` when it is already active.',
        type: Number,
        nullable: true,
        example: 32,
    })
    secondsRemaining: number | null;

    @ApiProperty({ description: 'Wallet creation date.', format: 'date-time' })
    createdAt: string;
}

@ApiSchema({ name: 'WalletHolder', description: 'Wallet holder.' })
export class WalletHolderDoc {
    @ApiProperty({
        description: 'Holder name, the same as in the profile.',
        example: 'Bruno Andrade',
    })
    name: string;

    @ApiProperty({ description: 'Holder email.', example: 'bruno@pucminas.edu.br' })
    email: string;

    @ApiProperty({
        description: 'CPF with the first three and last two digits hidden.',
        example: '***.456.789-**',
    })
    cpf: string;
}

@ApiSchema({ name: 'WalletAccount', description: 'Wallet account number on Asaas.' })
export class WalletAccountDoc {
    @ApiProperty({ description: 'Branch.', example: '0001' })
    agency: string;

    @ApiProperty({ description: 'Account number, without the check digit.', example: '359249' })
    number: string;

    @ApiProperty({ description: 'Account check digit.', example: '3' })
    digit: string;
}

@ApiSchema({
    name: 'WalletEarnings',
    description: 'Amounts the platform has already transferred to the wallet, in cents.',
})
export class WalletEarningsDoc {
    @ApiProperty({
        description: "Completed transfers, already credited to the driver's account on Asaas.",
        example: 9500,
    })
    receivedCents: number;

    @ApiProperty({
        description:
            'Transfers of already confirmed payments that Asaas has yet to credit. Charges ' +
            'nobody paid are not included.',
        example: 2250,
    })
    toReleaseCents: number;
}

@ApiSchema({
    name: 'WalletDetailsResponse',
    description: "Details of the driver's active wallet.",
})
export class WalletDetailsResponseDoc {
    @ApiProperty({ type: WalletHolderDoc })
    holder: WalletHolderDoc;

    @ApiProperty({
        description: 'Account on Asaas. `null` if Asaas has not generated the number yet.',
        type: WalletAccountDoc,
        nullable: true,
    })
    account: WalletAccountDoc | null;

    @ApiProperty({
        description: 'Identifier (walletId) of the subaccount on Asaas.',
        example: '4f1c2b3a-9d8e-4c7b-a6f5-0123456789ab',
    })
    asaasWalletId: string;

    @ApiProperty({ type: WalletEarningsDoc })
    earnings: WalletEarningsDoc;

    @ApiProperty({
        description:
            'Address of the Asaas website, where the driver sees the balance, the statement and ' +
            'makes withdrawals.',
        example: 'https://sandbox.asaas.com',
    })
    panelUrl: string;

    @ApiProperty({ description: 'Wallet creation date.', format: 'date-time' })
    createdAt: string;
}
