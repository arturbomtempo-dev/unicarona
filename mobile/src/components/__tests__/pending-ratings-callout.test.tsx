import { fireEvent, render, screen } from '@testing-library/react-native';

import { PendingRatingsCallout } from '@/components/rides/pending-ratings-callout';

describe('PendingRatingsCallout', () => {
    it('calls the driver to rate and uses the singular for one ride', async () => {
        const onPress = jest.fn();
        await render(<PendingRatingsCallout count={1} onPress={onPress} />);

        expect(screen.getByText('Uma corrida espera sua avaliação')).toBeTruthy();
        await fireEvent.press(screen.getByText('Avaliar passageiros'));

        expect(onPress).toHaveBeenCalledTimes(1);
    });

    it('shows how many rides are waiting', async () => {
        await render(<PendingRatingsCallout count={3} onPress={jest.fn()} />);

        expect(screen.getByText('3 corridas esperam sua avaliação')).toBeTruthy();
    });
});
