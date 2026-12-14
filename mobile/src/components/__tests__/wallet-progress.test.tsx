import { render, screen } from '@testing-library/react-native';

import { WalletProgress } from '@/components/wallet-progress';
import type { WalletStep } from '@/lib/wallet-api';

const steps: WalletStep[] = [
    { key: 'data_sent', state: 'done' },
    { key: 'activation_email', state: 'done' },
    { key: 'asaas_access', state: 'in_progress' },
    { key: 'documents', state: 'pending' },
    { key: 'release', state: 'pending' },
];

describe('WalletProgress', () => {
    it('lists every step with its state for screen readers', async () => {
        await render(<WalletProgress steps={steps} />);

        expect(screen.getByLabelText('Dados enviados: concluída')).toBeTruthy();
        expect(screen.getByLabelText('E-mail de ativação: concluída')).toBeTruthy();
        expect(screen.getByLabelText('Acesso ao Asaas: em andamento')).toBeTruthy();
        expect(screen.getByLabelText('Documentos: aguardando')).toBeTruthy();
        expect(screen.getByLabelText('Carteira liberada: aguardando')).toBeTruthy();
    });

    it('explains that documents are sent on the Asaas site', async () => {
        await render(<WalletProgress steps={steps} />);

        expect(
            screen.getByText('Você envia os documentos de identidade no site do Asaas.')
        ).toBeTruthy();
    });
});
