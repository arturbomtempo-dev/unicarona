import { fireEvent, render, screen } from '@testing-library/react-native';

import { WalletDetails } from '@/components/wallet-details';
import type { WalletDetails as WalletDetailsData } from '@/lib/wallet-api';

const details: WalletDetailsData = {
    holder: { name: 'Bruno Andrade', email: 'bruno@pucminas.edu.br', cpf: '***.982.247-**' },
    account: { agency: '0001', number: '359249', digit: '3' },
    asaasWalletId: 'wallet_abc',
    earnings: { receivedCents: 123456, toReleaseCents: 225 },
    panelUrl: 'https://sandbox.asaas.com',
    createdAt: '2026-10-04T12:00:00.000Z',
};

describe('WalletDetails', () => {
    it('shows what was received and what is to be released in reais', async () => {
        await render(<WalletDetails details={details} onOpenPanel={jest.fn()} />);

        expect(screen.getByText('R$ 1.234,56')).toBeTruthy();
        expect(screen.getByText('R$ 2,25')).toBeTruthy();
    });

    it('shows the holder and the Asaas account', async () => {
        await render(<WalletDetails details={details} onOpenPanel={jest.fn()} />);

        expect(screen.getByText('***.982.247-**')).toBeTruthy();
        expect(screen.getByText('0001')).toBeTruthy();
        expect(screen.getByText('359249-3')).toBeTruthy();
        expect(screen.getByText('wallet_abc')).toBeTruthy();
    });

    it('says the account number is being generated when Asaas has none yet', async () => {
        await render(
            <WalletDetails details={{ ...details, account: null }} onOpenPanel={jest.fn()} />
        );

        expect(screen.getAllByText('Em geração')).toHaveLength(2);
    });

    it('opens the Asaas site from the button', async () => {
        const onOpenPanel = jest.fn();
        await render(<WalletDetails details={details} onOpenPanel={onOpenPanel} />);

        await fireEvent.press(screen.getByRole('button', { name: 'Ver saldo e sacar no Asaas' }));

        expect(onOpenPanel).toHaveBeenCalledTimes(1);
    });

    it('does not offer to publish a ride from the wallet', async () => {
        await render(<WalletDetails details={details} onOpenPanel={jest.fn()} />);

        expect(screen.queryByRole('button', { name: 'Publicar carona' })).toBeNull();
    });

    it('explains what the amount to release is when the help button is pressed', async () => {
        await render(<WalletDetails details={details} onOpenPanel={jest.fn()} />);

        await fireEvent.press(screen.getByRole('button', { name: 'O que é o valor a liberar' }));

        expect(screen.getByText(/ainda vai creditar na sua conta/)).toBeTruthy();
    });
});
