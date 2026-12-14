import { fireEvent, render, screen } from '@testing-library/react-native';

import { InfoTip } from '../info-tip';

describe('InfoTip', () => {
    it('keeps the explanation hidden until the help button is pressed', async () => {
        await render(<InfoTip label="O que é isto" text="Explicação curta." />);

        expect(screen.queryByText('Explicação curta.')).toBeNull();

        await fireEvent.press(screen.getByRole('button', { name: 'O que é isto' }));

        expect(screen.getByText('Explicação curta.')).toBeTruthy();
    });

    it('closes the explanation when the person taps outside of it', async () => {
        await render(<InfoTip label="O que é isto" text="Explicação curta." />);
        await fireEvent.press(screen.getByRole('button', { name: 'O que é isto' }));

        await fireEvent.press(screen.getByLabelText('Fechar explicação'));

        expect(screen.queryByText('Explicação curta.')).toBeNull();
    });
});
