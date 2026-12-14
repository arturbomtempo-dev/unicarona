import { fireEvent, render, screen } from '@testing-library/react-native';

import { RideHistoryReceiptDialog } from '@/components/rides/ride-history-receipt-dialog';
import type { RideHistoryEntry } from '@/lib/rides-api';

const completedAt = new Date(2026, 8, 15, 7, 55).toISOString();

const taken: RideHistoryEntry = {
    id: 'r1',
    origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
    destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
    departureAt: new Date(2026, 8, 15, 7, 20).toISOString(),
    seats: 3,
    vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
    price: { fareCents: 501, feeCents: 99, totalCents: 600 },
    status: 'completed',
    startedAt: completedAt,
    completedAt,
    createdAt: completedAt,
    updatedAt: completedAt,
    role: 'passenger',
    driver: { id: 'd1', name: 'Bruno Andrade', avatarUrl: null },
    passengers: [],
    earnedCents: null,
    myRatings: [],
    receivedRatings: [],
    pendingRatingCount: 0,
};

const offered: RideHistoryEntry = {
    ...taken,
    role: 'driver',
    driver: { id: 'me', name: 'Artur Bomtempo', avatarUrl: null },
    passengers: [{ id: 'p1', name: 'Camila Ribeiro', avatarUrl: null }],
    earnedCents: 480,
};

describe('RideHistoryReceiptDialog', () => {
    it('shows what the passenger paid, split into fare and fee', async () => {
        await render(
            <RideHistoryReceiptDialog
                ride={taken}
                viewerName="Camila Ribeiro"
                onClose={jest.fn()}
            />
        );

        expect(screen.getByText('Comprovante da carona')).toBeTruthy();
        expect(screen.getByText('Viagem em 15 de setembro de 2026.')).toBeTruthy();
        expect(screen.getByText('Camila Ribeiro')).toBeTruthy();
        expect(screen.getByText('Bruno Andrade')).toBeTruthy();
        expect(screen.getByText('Estação Gameleira → PUC Minas')).toBeTruthy();
        expect(screen.getByText('07:20')).toBeTruthy();
        expect(screen.getByText('R$ 5,01')).toBeTruthy();
        expect(screen.getByText('R$ 0,99')).toBeTruthy();
        expect(screen.getByText('Total pago')).toBeTruthy();
        expect(screen.getByText('R$ 6,00')).toBeTruthy();
    });

    it('shows the passengers and what the driver received', async () => {
        await render(
            <RideHistoryReceiptDialog
                ride={offered}
                viewerName="Artur Bomtempo"
                onClose={jest.fn()}
            />
        );

        expect(screen.getByText('Passageiro')).toBeTruthy();
        expect(screen.getByText('Camila Ribeiro')).toBeTruthy();
        expect(screen.getByText('Tarifa por passageiro')).toBeTruthy();
        expect(screen.getByText('Total recebido')).toBeTruthy();
        expect(screen.getByText('R$ 4,80')).toBeTruthy();
        expect(screen.queryByText('Total pago')).toBeNull();
        expect(screen.queryByText('Taxa de serviço')).toBeNull();
    });

    it('lists every passenger of a shared ride', async () => {
        const shared: RideHistoryEntry = {
            ...offered,
            passengers: [
                ...offered.passengers,
                { id: 'p2', name: 'Lucas Fernandes', avatarUrl: null },
            ],
        };
        await render(
            <RideHistoryReceiptDialog
                ride={shared}
                viewerName="Artur Bomtempo"
                onClose={jest.fn()}
            />
        );

        expect(screen.getByText('Passageiros')).toBeTruthy();
        expect(screen.getByText('Camila Ribeiro, Lucas Fernandes')).toBeTruthy();
    });

    it('closes from the X and from the bottom button', async () => {
        const onClose = jest.fn();
        await render(
            <RideHistoryReceiptDialog ride={taken} viewerName="Camila Ribeiro" onClose={onClose} />
        );

        await fireEvent.press(screen.getByRole('button', { name: 'Fechar comprovante' }));
        await fireEvent.press(screen.getByText('Fechar'));

        expect(onClose).toHaveBeenCalledTimes(2);
    });

    it('renders nothing without a ride', async () => {
        await render(
            <RideHistoryReceiptDialog ride={null} viewerName="Camila Ribeiro" onClose={jest.fn()} />
        );

        expect(screen.queryByText('Comprovante da carona')).toBeNull();
    });

    it('shows the ratings given, with names, and the ratings received, without names', async () => {
        const rated: RideHistoryEntry = {
            ...offered,
            passengers: [
                { id: 'p1', name: 'Camila Ribeiro', avatarUrl: null },
                { id: 'p2', name: 'Lucas Fernandes', avatarUrl: null },
            ],
            myRatings: [
                { rateeId: 'p2', score: 4, comment: 'Chegou no horário.', createdAt: completedAt },
            ],
            receivedRatings: [{ score: 5, comment: 'Ótimo motorista.', createdAt: completedAt }],
            pendingRatingCount: 1,
        };
        const onRate = jest.fn();
        await render(
            <RideHistoryReceiptDialog
                ride={rated}
                viewerName="Artur Bomtempo"
                onClose={jest.fn()}
                onRate={onRate}
            />
        );

        expect(screen.getByText('Sua avaliação')).toBeTruthy();
        expect(screen.getAllByText('Lucas Fernandes').length).toBeGreaterThan(0);
        expect(screen.getByText('Chegou no horário.')).toBeTruthy();
        expect(screen.getByLabelText('Nota 4 de 5')).toBeTruthy();
        expect(screen.getByText('Avaliação recebida')).toBeTruthy();
        expect(screen.getByText('Ótimo motorista.')).toBeTruthy();
        expect(screen.getByLabelText('Nota 5 de 5')).toBeTruthy();

        await fireEvent.press(screen.getByText('Avaliar passageiro'));

        expect(onRate).toHaveBeenCalledWith(rated);
    });

    it('explains when nothing was rated yet and hides the button without a pending rating', async () => {
        await render(
            <RideHistoryReceiptDialog
                ride={taken}
                viewerName="Camila Ribeiro"
                onClose={jest.fn()}
                onRate={jest.fn()}
            />
        );

        expect(screen.getByText('Você ainda não avaliou esta corrida.')).toBeTruthy();
        expect(screen.getByText('Ninguém avaliou você nesta corrida ainda.')).toBeTruthy();
        expect(screen.queryByText('Avaliar motorista')).toBeNull();
    });

    it('shows a driver ride nobody boarded with nothing received', async () => {
        await render(
            <RideHistoryReceiptDialog
                ride={{ ...offered, passengers: [], earnedCents: null }}
                viewerName="Artur Bomtempo"
                onClose={jest.fn()}
            />
        );

        expect(screen.getByText('Passageiros')).toBeTruthy();
        expect(screen.getByText('Nenhum')).toBeTruthy();
        expect(screen.getByText('R$ 0,00')).toBeTruthy();
    });

    it('lists several ratings given and received, with and without a comment', async () => {
        const rated: RideHistoryEntry = {
            ...offered,
            passengers: [
                { id: 'p1', name: 'Camila Ribeiro', avatarUrl: null },
                { id: 'p2', name: 'Lucas Fernandes', avatarUrl: null },
            ],
            myRatings: [
                { rateeId: 'p1', score: 3, comment: null, createdAt: completedAt },
                { rateeId: 'p2', score: 5, comment: 'Pontual.', createdAt: completedAt },
            ],
            receivedRatings: [
                { score: 4, comment: null, createdAt: completedAt },
                { score: 2, comment: 'Atrasou.', createdAt: new Date(2026, 8, 16).toISOString() },
            ],
        };
        await render(
            <RideHistoryReceiptDialog
                ride={rated}
                viewerName="Artur Bomtempo"
                onClose={jest.fn()}
            />
        );

        expect(screen.getByText('Suas avaliações')).toBeTruthy();
        expect(screen.getByLabelText('Nota 3 de 5')).toBeTruthy();
        expect(screen.getByText('Pontual.')).toBeTruthy();
        expect(screen.getByText('Avaliações recebidas')).toBeTruthy();
        expect(screen.getByLabelText('Nota 4 de 5')).toBeTruthy();
        expect(screen.getByText('Atrasou.')).toBeTruthy();
    });

    it('hides the driver name on the rating a passenger gave', async () => {
        await render(
            <RideHistoryReceiptDialog
                ride={{
                    ...taken,
                    myRatings: [{ rateeId: 'd1', score: 5, comment: null, createdAt: completedAt }],
                }}
                viewerName="Camila Ribeiro"
                onClose={jest.fn()}
            />
        );

        expect(screen.getByText('Sua avaliação')).toBeTruthy();
        expect(screen.getByLabelText('Nota 5 de 5')).toBeTruthy();
        expect(screen.getAllByText('Bruno Andrade')).toHaveLength(1);
    });
});
