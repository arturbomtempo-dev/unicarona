import { ApiProperty, ApiSchema } from '@nestjs/swagger';

const PAYMENT_STATUSES = ['pending', 'paid', 'expired', 'cancelled', 'refund_pending', 'refunded'];

@ApiSchema({
    name: 'PaymentResponse',
    description: 'PIX charge for an approved ride request.',
})
export class PaymentResponseDoc {
    @ApiProperty({ description: 'Identifier of the paid request.', format: 'uuid' })
    requestId: string;

    @ApiProperty({
        description:
            'Charge status: `pending` awaiting payment, `paid` confirmed, `expired` not paid ' +
            'within 15 minutes and the seat was released, `cancelled` cancelled before payment, ' +
            '`refund_pending` refund requested and `refunded` refunded.',
        enum: PAYMENT_STATUSES,
        example: 'pending',
    })
    status: string;

    @ApiProperty({
        description: 'Total amount charged to the passenger, in cents (fare plus fee).',
        example: 600,
    })
    amountCents: number;

    @ApiProperty({
        description: 'Payment deadline. After it the seat is released.',
        format: 'date-time',
        example: '2026-11-05T14:15:00.000Z',
    })
    expiresAt: string;

    @ApiProperty({
        description: 'When the payment was confirmed, or `null` if it has not been yet.',
        format: 'date-time',
        nullable: true,
        example: null,
    })
    paidAt: string | null;

    @ApiProperty({
        description: 'PIX copy-and-paste code. Only present while the charge is pending.',
        nullable: true,
        example: '00020126580014br.gov.bcb.pix0136example',
    })
    pixCopyPaste: string | null;

    @ApiProperty({
        description:
            'PIX QR code image in base64 (PNG), without prefix. Only present while the charge is ' +
            'pending.',
        nullable: true,
        example: 'iVBORw0KGgoAAAANSUhEUgAA',
    })
    pixQrCodeImage: string | null;
}

@ApiSchema({
    name: 'PaymentSummary',
    description: 'Charge summary inside the request, or `null` when there is no charge yet.',
})
export class PaymentSummaryDoc {
    @ApiProperty({ enum: PAYMENT_STATUSES, example: 'pending' })
    status: string;

    @ApiProperty({ description: 'Total amount in cents.', example: 600 })
    amountCents: number;

    @ApiProperty({ format: 'date-time', example: '2026-11-05T14:15:00.000Z' })
    expiresAt: string;
}

@ApiSchema({
    name: 'AsaasAuthorizationRequest',
    description:
        'Authorization request for a critical operation sent by Asaas before it is carried out.',
})
export class AsaasAuthorizationBodyDoc {
    @ApiProperty({
        description: 'Operation type. Only `PIX_REFUND` (PIX refund) can be approved.',
        example: 'PIX_REFUND',
    })
    type: string;

    @ApiProperty({
        description: 'Refund data, present when the type is `PIX_REFUND`.',
        required: false,
        example: { value: 6, originalTransaction: { value: 6 } },
    })
    pixRefund?: { value: number; originalTransaction?: { value?: number } };
}

@ApiSchema({
    name: 'AsaasAuthorizationResponse',
    description: 'Authorization response expected by Asaas.',
})
export class AsaasAuthorizationResponseDoc {
    @ApiProperty({ enum: ['APPROVED', 'REFUSED'], example: 'APPROVED' })
    status: string;

    @ApiProperty({
        description: 'Reason for the refusal, present only when `status` is `REFUSED`.',
        required: false,
        example: 'Operação não prevista.',
    })
    refuseReason?: string;
}

@ApiSchema({
    name: 'AsaasWebhookRequest',
    description: 'Notification sent by Asaas when a charge changes status.',
})
export class AsaasWebhookBodyDoc {
    @ApiProperty({
        description:
            'Event type. Only payment received, confirmed and refunded events trigger actions.',
        example: 'PAYMENT_RECEIVED',
    })
    event: string;

    @ApiProperty({
        description: 'Charge the event refers to.',
        required: false,
        example: { id: 'pay_y747nygx5q80aff5' },
    })
    payment?: { id: string };
}
