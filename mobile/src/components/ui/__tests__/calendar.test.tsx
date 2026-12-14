import { fireEvent, render, screen } from '@testing-library/react-native';

import { Calendar } from '../calendar';

const today = new Date(2026, 8, 20);

describe('Calendar', () => {
    it('shows the current month and selects a day on press', async () => {
        const onSelect = jest.fn();
        await render(<Calendar today={today} onSelect={onSelect} />);

        expect(screen.getByText('Setembro de 2026')).toBeTruthy();
        await fireEvent.press(
            screen.getByRole('button', { name: 'terça-feira, 22 de setembro de 2026' })
        );

        expect(onSelect).toHaveBeenCalledTimes(1);
        const selectedDate: Date = onSelect.mock.calls[0][0];
        expect([
            selectedDate.getFullYear(),
            selectedDate.getMonth(),
            selectedDate.getDate(),
        ]).toEqual([2026, 8, 22]);
    });

    it('blocks the days before the minimum date', async () => {
        const onSelect = jest.fn();
        await render(<Calendar today={today} min={today} onSelect={onSelect} />);

        const yesterday = screen.getByRole('button', { name: 'sábado, 19 de setembro de 2026' });
        await fireEvent.press(yesterday);

        expect(yesterday.props.accessibilityState).toMatchObject({ disabled: true });
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('navigates between months but not before the minimum month', async () => {
        await render(<Calendar today={today} min={today} onSelect={jest.fn()} />);

        await fireEvent.press(screen.getByRole('button', { name: 'Próximo mês' }));
        expect(screen.getByText('Outubro de 2026')).toBeTruthy();

        await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }));
        expect(screen.getByText('Setembro de 2026')).toBeTruthy();
        expect(
            screen.getByRole('button', { name: 'Mês anterior' }).props.accessibilityState
        ).toMatchObject({
            disabled: true,
        });
    });

    it('marks the chosen day as selected', async () => {
        await render(<Calendar today={today} value={new Date(2026, 8, 25)} onSelect={jest.fn()} />);

        expect(
            screen.getByRole('button', { name: 'sexta-feira, 25 de setembro de 2026' }).props
                .accessibilityState
        ).toMatchObject({ selected: true });
    });
});
