import { ApiError, type ApiClient } from './api-client';

export interface PostalCodeAddress {
    postalCode: string;
    address: string;
    province: string;
    city: string;
    state: string;
}

export type PostalCodeLookup =
    | { status: 'found'; address: PostalCodeAddress }
    | { status: 'not_found' }
    | { status: 'unavailable' };

export async function lookupPostalCode(
    api: ApiClient,
    postalCode: string
): Promise<PostalCodeLookup> {
    try {
        const address = await api.get<PostalCodeAddress>(`/postal-codes/${postalCode}`);
        return { status: 'found', address };
    } catch (error) {
        if (error instanceof ApiError && error.kind === 'http' && error.status === 404) {
            return { status: 'not_found' };
        }
        return { status: 'unavailable' };
    }
}
