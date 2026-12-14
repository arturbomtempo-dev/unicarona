import { describe, expect, it, vi, type Mock } from 'vitest';

import { ApiError, type ApiClient } from '../api-client';
import { lookupPostalCode, type PostalCodeAddress } from '../postal-code-api';

const address: PostalCodeAddress = {
    postalCode: '30535901',
    address: 'Avenida Dom José Gaspar',
    province: 'Coração Eucarístico',
    city: 'Belo Horizonte',
    state: 'MG',
};

const apiWith = (get: Mock) => ({ get }) as unknown as ApiClient;

describe('lookupPostalCode', () => {
    it('returns the address of a known postal code', async () => {
        const get = vi.fn().mockResolvedValue(address);

        await expect(lookupPostalCode(apiWith(get), '30535901')).resolves.toEqual({
            status: 'found',
            address,
        });
        expect(get).toHaveBeenCalledWith('/postal-codes/30535901');
    });

    it('reports an unknown postal code', async () => {
        const get = vi.fn().mockRejectedValue(new ApiError('http', 'Not found', { status: 404 }));

        await expect(lookupPostalCode(apiWith(get), '99999999')).resolves.toEqual({
            status: 'not_found',
        });
    });

    it.each([
        new ApiError('network', 'offline'),
        new ApiError('http', 'Bad gateway', { status: 502 }),
        new Error('unexpected'),
    ])('treats %s as the lookup being unavailable', async (error) => {
        const get = vi.fn().mockRejectedValue(error);

        await expect(lookupPostalCode(apiWith(get), '30535901')).resolves.toEqual({
            status: 'unavailable',
        });
    });
});
