import { fireEvent, render, screen } from '@testing-library/react-native';

import { StatusBadge } from '../badge';
import { Button } from '../button';

describe('Button', () => {
    it('calls onPress when pressed', async () => {
        const onPress = jest.fn();
        await render(<Button label="Salvar" onPress={onPress} />);

        await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

        expect(onPress).toHaveBeenCalledTimes(1);
    });

    it('does not call onPress when disabled', async () => {
        const onPress = jest.fn();
        await render(<Button label="Salvar" disabled onPress={onPress} />);

        await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

        expect(onPress).not.toHaveBeenCalled();
    });

    it('is busy and not pressable while loading', async () => {
        const onPress = jest.fn();
        await render(<Button label="Salvar" loading onPress={onPress} />);

        const button = screen.getByRole('button', { name: 'Salvar' });
        await fireEvent.press(button);

        expect(button.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
        expect(onPress).not.toHaveBeenCalled();
    });
});

describe('StatusBadge', () => {
    it('shows the Portuguese status label', async () => {
        await render(<StatusBadge status="awaiting-payment" />);

        expect(screen.getByText('Aguardando pagamento')).toBeTruthy();
    });
});
