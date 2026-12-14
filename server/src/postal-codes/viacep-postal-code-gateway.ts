import { Injectable } from '@nestjs/common';
import {
    PostalCodeGateway,
    PostalCodeLookupError,
    type PostalCodeAddress,
} from './postal-code-gateway.js';

const VIACEP_URL = 'https://viacep.com.br/ws';
const REQUEST_TIMEOUT_MS = 6000;

interface ViaCepResponse {
    erro?: boolean | string;
    logradouro?: string;
    bairro?: string;
    localidade?: string;
    uf?: string;
}

@Injectable()
export class ViaCepPostalCodeGateway extends PostalCodeGateway {
    async find(postalCode: string): Promise<PostalCodeAddress | null> {
        let response: Response;
        try {
            response = await fetch(`${VIACEP_URL}/${postalCode}/json/`, {
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            });
        } catch (cause) {
            throw new PostalCodeLookupError('ViaCEP is unreachable', { cause });
        }

        if (response.status === 400) {
            return null;
        }
        if (!response.ok) {
            throw new PostalCodeLookupError(`ViaCEP responded ${response.status}`);
        }

        const body = (await response.json().catch(() => null)) as ViaCepResponse | null;
        if (!body) {
            throw new PostalCodeLookupError('ViaCEP returned an unreadable body');
        }
        if (body.erro) {
            return null;
        }

        return {
            postalCode,
            address: body.logradouro ?? '',
            province: body.bairro ?? '',
            city: body.localidade ?? '',
            state: body.uf ?? '',
        };
    }
}
