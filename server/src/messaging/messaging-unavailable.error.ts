import { ServiceUnavailableException } from '@nestjs/common';

export const MESSAGING_UNAVAILABLE_MESSAGE =
    'O processamento em segundo plano está indisponível no momento. Tente novamente mais tarde.';

export class MessagingUnavailableError extends ServiceUnavailableException {
    constructor() {
        super(MESSAGING_UNAVAILABLE_MESSAGE);
    }
}
