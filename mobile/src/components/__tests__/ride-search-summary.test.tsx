import { fireEvent, render, screen } from '@testing-library/react-native';

import { RideSearchSummary } from '@/components/rides/ride-search-summary';

const date = new Date(2026, 9, 27);

describe('RideSearchSummary', () => {
    it('shows the searched route and day', async () => {
        await render(
            <RideSearchSummary
                origin="Estação Gameleira"
                destination="PUC Minas Carreiras - Prédio 17"
                date={date}
                onPress={jest.fn()}
            />
        );

        expect(screen.getByText('Estação Gameleira')).toBeTruthy();
        expect(screen.getByText('PUC Minas Carreiras - Prédio 17')).toBeTruthy();
        expect(screen.getByText('27 out 2026')).toBeTruthy();
        expect(screen.getByText('Editar')).toBeTruthy();
    });

    it('describes the whole search to screen readers and opens it on press', async () => {
        const onPress = jest.fn();
        await render(
            <RideSearchSummary
                origin="Estação Gameleira"
                destination="PUC Minas Carreiras - Prédio 17"
                date={date}
                onPress={onPress}
            />
        );

        await fireEvent.press(
            screen.getByRole('button', {
                name:
                    'Editar busca: de Estação Gameleira para PUC Minas Carreiras - Prédio 17, ' +
                    'terça-feira, 27 de outubro de 2026',
            })
        );

        expect(onPress).toHaveBeenCalledTimes(1);
    });
});
