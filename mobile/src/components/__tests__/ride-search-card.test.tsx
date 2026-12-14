import { fireEvent, render, screen } from '@testing-library/react-native';

import { RideSearchCard } from '@/components/rides/ride-search-card';
import type { RideSearchResult } from '@/lib/rides-api';

const departureAt = new Date(2026, 9, 21, 8, 10).toISOString();

const ride: RideSearchResult = {
    id: 'r1',
    origin: { label: 'Praça da Liberdade', latitude: -19.9321, longitude: -43.9378 },
    destination: {
        label: 'PUC Minas, Campus Coração Eucarístico',
        latitude: -19.9227,
        longitude: -43.9925,
    },
    departureAt,
    seats: 3,
    vehicle: { model: 'Honda Fit 2020', plate: 'QWE2R34' },
    price: { fareCents: 525, feeCents: 75, totalCents: 600 },
    status: 'published',
    startedAt: null,
    completedAt: null,
    createdAt: departureAt,
    updatedAt: departureAt,
    driver: { id: 'd1', name: 'Lucas Fernandes', university: 'PUC Minas', avatarUrl: null },
    originDistanceMeters: 240,
    destinationDistanceMeters: 85,
    myRequestStatus: null,
};

describe('RideSearchCard', () => {
    it('shows the driver, the car and that the ride accepts requests', async () => {
        await render(<RideSearchCard ride={ride} onPress={jest.fn()} />);

        expect(screen.getByText('Lucas Fernandes')).toBeTruthy();
        expect(screen.getByText('Honda Fit 2020')).toBeTruthy();
        expect(screen.getByText('Aceitando pedidos')).toBeTruthy();
        expect(screen.getByText('LF')).toBeTruthy();
    });

    it('shows the route, the time, the seats and the passenger total', async () => {
        await render(<RideSearchCard ride={ride} onPress={jest.fn()} />);

        expect(screen.getByText('Praça da Liberdade')).toBeTruthy();
        expect(screen.getByText('PUC Minas, Campus Coração Eucarístico')).toBeTruthy();
        expect(screen.getByText('08:10')).toBeTruthy();
        expect(screen.getByText('3 vagas disponíveis')).toBeTruthy();
        expect(screen.getByText('R$ 6,00')).toBeTruthy();
    });

    it('uses the singular for a single seat', async () => {
        await render(<RideSearchCard ride={{ ...ride, seats: 1 }} onPress={jest.fn()} />);

        expect(screen.getByText('1 vaga disponível')).toBeTruthy();
    });

    it('shows a visible button that requests the ride', async () => {
        const onPress = jest.fn();
        await render(<RideSearchCard ride={ride} onPress={onPress} />);

        expect(screen.getByText('Solicitar carona')).toBeTruthy();
        await fireEvent.press(
            screen.getByRole('button', {
                name:
                    'Solicitar carona de Lucas Fernandes, de Praça da Liberdade até PUC Minas, ' +
                    'Campus Coração Eucarístico, às 08:10, 3 vagas disponíveis, R$ 6,00',
            })
        );

        expect(onPress).toHaveBeenCalledWith(ride);
    });

    it('also requests the ride when the card itself is pressed', async () => {
        const onPress = jest.fn();
        await render(<RideSearchCard ride={ride} onPress={onPress} />);

        await fireEvent.press(screen.getByText('Praça da Liberdade'));

        expect(onPress).toHaveBeenCalledWith(ride);
    });

    it('announces only two actions to screen readers: the driver profile and the request', async () => {
        await render(<RideSearchCard ride={ride} onPress={jest.fn()} onDriverPress={jest.fn()} />);

        const names = screen
            .getAllByRole('button')
            .map((button) => button.props.accessibilityLabel as string);

        expect(names).toHaveLength(2);
        expect(names[0]).toBe('Ver perfil de Lucas Fernandes');
        expect(names[1]).toMatch(/^Solicitar carona de Lucas Fernandes/);
    });

    it('opens the driver profile without requesting the ride', async () => {
        const onPress = jest.fn();
        const onDriverPress = jest.fn();
        await render(
            <RideSearchCard ride={ride} onPress={onPress} onDriverPress={onDriverPress} />
        );

        await fireEvent.press(
            screen.getByRole('button', { name: 'Ver perfil de Lucas Fernandes' })
        );

        expect(onDriverPress).toHaveBeenCalledWith(ride);
        expect(onPress).not.toHaveBeenCalled();
    });

    it('shows a pending request instead of offering to request again', async () => {
        const onPress = jest.fn();
        await render(
            <RideSearchCard ride={{ ...ride, myRequestStatus: 'pending' }} onPress={onPress} />
        );

        expect(screen.getByText('Pedido enviado')).toBeTruthy();
        expect(screen.queryByText('Aceitando pedidos')).toBeNull();
        expect(screen.queryByText('Solicitar carona')).toBeNull();
        await fireEvent.press(screen.getByRole('button', { name: /Acompanhar em Viagens$/ }));

        expect(onPress).toHaveBeenCalledWith({ ...ride, myRequestStatus: 'pending' });
    });

    it('shows an approved seat', async () => {
        await render(
            <RideSearchCard ride={{ ...ride, myRequestStatus: 'approved' }} onPress={jest.fn()} />
        );

        expect(screen.getByText('Vaga aprovada')).toBeTruthy();
        expect(screen.getByText('Acompanhar em Viagens')).toBeTruthy();
    });
});
