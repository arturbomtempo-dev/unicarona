import DriverProfileScreen from '@/app/motorista/[id]';
import { driverProfileHref } from '@/lib/public-profile';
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

describe('DriverProfileScreen', () => {
    beforeEach(() => {
        mockBack.mockClear();
    });

    it('shows name, university, rating and rides of the driver', async () => {
        mockParams = {
            id: 'd1',
            name: 'Lucas Fernandes',
            university: 'CEFET-MG',
            rating: '4.7',
            ridesCount: '54',
        };
        await render(<DriverProfileScreen />);

        expect(screen.getByText('Lucas Fernandes')).toBeTruthy();
        expect(screen.getByText('CEFET-MG')).toBeTruthy();
        expect(screen.getByText('4,7')).toBeTruthy();
        expect(screen.getByText('54')).toBeTruthy();
    });

    it('shows the empty state when the driver has no rating yet', async () => {
        mockParams = { id: 'd2', name: 'Camila Ribeiro', university: 'PUC Minas' };
        await render(<DriverProfileScreen />);

        expect(screen.getByText('Ainda sem avaliações por aqui.')).toBeTruthy();
    });

    it('shows an error state when no profile data arrives', async () => {
        mockParams = { id: 'd3' };
        await render(<DriverProfileScreen />);

        expect(screen.getByText('Não foi possível carregar este perfil.')).toBeTruthy();
    });

    it('goes back when pressing the back button', async () => {
        mockParams = { id: 'd1', name: 'Lucas Fernandes' };
        await render(<DriverProfileScreen />);

        await fireEvent.press(screen.getByLabelText('Voltar'));
        expect(mockBack).toHaveBeenCalled();
    });

    it('builds the route with the profile data', async () => {
        expect(
            driverProfileHref({
                id: 'd1',
                name: 'Lucas',
                university: 'CEFET-MG',
                avatarUrl: null,
                rating: 4.7,
                ridesCount: 54,
            })
        ).toEqual({
            pathname: '/motorista/[id]',
            params: {
                id: 'd1',
                name: 'Lucas',
                university: 'CEFET-MG',
                ridesCount: '54',
                rating: '4.7',
            },
        });
    });
});
