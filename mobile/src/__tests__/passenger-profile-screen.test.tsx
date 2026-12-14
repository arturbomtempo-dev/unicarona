import PassengerProfileScreen from '@/app/passageiro/[id]';
import { passengerProfileHref } from '@/lib/public-profile';
import { fireEvent, render, screen } from '@testing-library/react-native';

const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
const mockColors = new Proxy({}, { get: () => '#000000' }) as Record<string, string>;

jest.mock('@/hooks/use-theme', () => ({
    useTheme: () => ({ theme: 'light', colors: mockColors }),
}));

jest.mock('expo-router', () => ({
    router: { back: (...args: unknown[]) => mockBack(...args) },
    useLocalSearchParams: () => mockParams,
}));

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

describe('PassengerProfileScreen', () => {
    beforeEach(() => {
        mockBack.mockClear();
    });

    it('shows name, university, rating and rides of the passenger', async () => {
        mockParams = {
            id: 'p1',
            name: 'Bruno Andrade',
            university: 'PUC Minas',
            rating: '4.9',
            ridesCount: '12',
        };
        await render(<PassengerProfileScreen />);

        expect(screen.getByText('Perfil do passageiro')).toBeTruthy();
        expect(screen.getByText('Bruno Andrade')).toBeTruthy();
        expect(screen.getByText('PUC Minas')).toBeTruthy();
        expect(screen.getByText('4,9')).toBeTruthy();
        expect(screen.getByText('12')).toBeTruthy();
    });

    it('shows the empty state when the passenger has no rating yet', async () => {
        mockParams = { id: 'p2', name: 'Marina Costa', university: 'UFMG' };
        await render(<PassengerProfileScreen />);

        expect(screen.getByText('Ainda sem avaliações por aqui.')).toBeTruthy();
    });

    it('goes back when pressing the back button', async () => {
        mockParams = { id: 'p1', name: 'Bruno Andrade' };
        await render(<PassengerProfileScreen />);

        await fireEvent.press(screen.getByLabelText('Voltar'));
        expect(mockBack).toHaveBeenCalled();
    });

    it('builds the route with the profile data', () => {
        expect(
            passengerProfileHref({
                id: 'p1',
                name: 'Bruno',
                university: 'PUC Minas',
                avatarUrl: null,
                rating: null,
                ridesCount: 0,
            })
        ).toEqual({
            pathname: '/passageiro/[id]',
            params: { id: 'p1', name: 'Bruno', university: 'PUC Minas', ridesCount: '0' },
        });
    });
});
