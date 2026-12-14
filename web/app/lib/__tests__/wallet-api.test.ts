import { describe, expect, it, vi, type Mock } from 'vitest';

import { ApiError, type ApiClient } from '../api-client';
import { createWallet, fetchWallet, fetchWalletDetails, type Wallet } from '../wallet-api';

const wallet: Wallet = {
    id: 'w1',
    status: 'in_progress',
    asaasWalletId: 'asaas_1',
    steps: [{ key: 'data_sent', state: 'done' }],
    secondsRemaining: 30,
    createdAt: '2026-10-04T12:00:00.000Z',
};

function apiWith(overrides: Partial<Record<'get' | 'post', Mock>>) {
    return { get: vi.fn(), post: vi.fn(), ...overrides } as unknown as ApiClient;
}

describe('wallet api', () => {
    it('returns the wallet of the signed in user', async () => {
        const get = vi.fn().mockResolvedValue(wallet);

        await expect(fetchWallet(apiWith({ get }))).resolves.toEqual(wallet);
        expect(get).toHaveBeenCalledWith('/wallets/me');
    });

    it('returns null when the wallet was not created yet', async () => {
        const get = vi.fn().mockRejectedValue(new ApiError('http', 'Not found', { status: 404 }));

        await expect(fetchWallet(apiWith({ get }))).resolves.toBeNull();
    });

    it.each([new ApiError('network', 'offline'), new ApiError('http', 'Server', { status: 500 })])(
        'keeps failing for %s',
        async (error) => {
            const get = vi.fn().mockRejectedValue(error);

            await expect(fetchWallet(apiWith({ get }))).rejects.toBe(error);
        }
    );

    it('sends the form data to create the wallet', async () => {
        const post = vi.fn().mockResolvedValue(wallet);
        const input = {
            birthDate: '2000-05-10',
            postalCode: '30535901',
            address: 'Avenida Dom José Gaspar',
            addressNumber: '500',
            province: 'Coração Eucarístico',
        };

        await expect(createWallet(apiWith({ post }), input)).resolves.toEqual(wallet);
        expect(post).toHaveBeenCalledWith('/wallets/me', input);
    });

    it('reads the details of the active wallet', async () => {
        const details = {
            holder: {
                name: 'Bruno Andrade',
                email: 'bruno@pucminas.edu.br',
                cpf: '***.982.247-**',
            },
            account: { agency: '0001', number: '359249', digit: '3' },
            asaasWalletId: 'asaas_1',
            earnings: { receivedCents: 950, toReleaseCents: 225 },
            panelUrl: 'https://sandbox.asaas.com',
            createdAt: '2026-10-04T12:00:00.000Z',
        };
        const get = vi.fn().mockResolvedValue(details);

        await expect(fetchWalletDetails(apiWith({ get }))).resolves.toEqual(details);
        expect(get).toHaveBeenCalledWith('/wallets/me/details');
    });
});
