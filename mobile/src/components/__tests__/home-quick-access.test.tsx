import { fireEvent, render, screen } from '@testing-library/react-native';

import { HomeQuickAccess } from '@/components/home/home-quick-access';

const mockNavigate = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
    router: {
        navigate: (...args: unknown[]) => mockNavigate(...args),
        push: (...args: unknown[]) => mockPush(...args),
    },
}));

describe('HomeQuickAccess', () => {
    beforeEach(() => {
        mockNavigate.mockReset();
        mockPush.mockReset();
    });

    it('keeps the three labels with their original text', async () => {
        await render(<HomeQuickAccess />);

        expect(screen.getByText('Buscar carona')).toBeTruthy();
        expect(screen.getByText('Minhas viagens')).toBeTruthy();
        expect(screen.getByText('Comprovantes')).toBeTruthy();
    });

    it('never lets a word break across lines, shrinking the text instead', async () => {
        await render(<HomeQuickAccess />);

        expect(screen.getByText('Comprovantes').props).toMatchObject({
            numberOfLines: 1,
            adjustsFontSizeToFit: true,
        });
        expect(screen.getByText('Buscar carona').props).toMatchObject({
            numberOfLines: 2,
            adjustsFontSizeToFit: true,
        });
        expect(screen.getByText('Minhas viagens').props).toMatchObject({
            numberOfLines: 2,
            adjustsFontSizeToFit: true,
        });
    });

    it('opens the search, the trips and the ride history', async () => {
        await render(<HomeQuickAccess />);

        await fireEvent.press(screen.getByRole('button', { name: 'Buscar carona' }));
        expect(mockNavigate).toHaveBeenCalledWith('/buscar');
        await fireEvent.press(screen.getByRole('button', { name: 'Minhas viagens' }));
        expect(mockNavigate).toHaveBeenCalledWith('/corrida');
        await fireEvent.press(screen.getByRole('button', { name: 'Comprovantes' }));
        expect(mockPush).toHaveBeenCalledWith('/historico');
    });
});
