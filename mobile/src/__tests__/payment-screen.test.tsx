import PaymentScreen from '@/app/pagamento/[id]';
import type { Payment } from '@/lib/payments-api';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockFetchPayment = jest.fn();
const mockSetString = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();

jest.mock('expo-router', () => ({
    router: {
        replace: (...args: unknown[]) => mockReplace(...args),
        back: (...args: unknown[]) => mockBack(...args),
    },
    useLocalSearchParams: () => ({ id: 'req-1' }),
}));

jest.mock('expo-clipboard', () => ({
    setStringAsync: (...args: unknown[]) => mockSetString(...args),
}));

jest.mock('@/lib/api', () => ({
    api: {},
    ...jest.requireActual('@/lib/api-client'),
}));

jest.mock('@/lib/payments-api', () => ({
    ...jest.requireActual('@/lib/payments-api'),
    fetchPayment: (...args: unknown[]) => mockFetchPayment(...args),
}));

jest.mock('@/components/ui/toaster', () => ({
    toast: {
        success: (...args: unknown[]) => mockToastSuccess(...args),
        error: (...args: unknown[]) => mockToastError(...args),
    },
}));

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

const payment = (overrides: Partial<Payment> = {}): Payment => ({
    requestId: 'req-1',
    status: 'pending',
    amountCents: 600,
    expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    paidAt: null,
    pixCopyPaste: '00020126pix-copy-paste',
    pixQrCodeImage: 'aW1hZ2U=',
    ...overrides,
});

describe('payment screen', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockSetString.mockResolvedValue(true);
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('uses a neutral description while the payment is loading', async () => {
        mockFetchPayment.mockReturnValue(new Promise(() => undefined));
        await render(<PaymentScreen />);

        expect(screen.getByLabelText('Carregando pagamento')).toBeTruthy();
        expect(screen.getByText('Consulte o pagamento da sua solicitação.')).toBeTruthy();
        expect(screen.queryByText('Pague em até 15 minutos para garantir a sua vaga.')).toBeNull();
    });

    it('uses a neutral description when the payment cannot be loaded', async () => {
        mockFetchPayment.mockRejectedValue(new Error('offline'));
        await render(<PaymentScreen />);

        expect(await screen.findByText('Não foi possível carregar o pagamento')).toBeTruthy();
        expect(screen.getByText('Consulte o pagamento da sua solicitação.')).toBeTruthy();
        expect(screen.queryByText('Pague em até 15 minutos para garantir a sua vaga.')).toBeNull();
    });

    it.each([
        ['pending', 'Pague em até 15 minutos para garantir a sua vaga.'],
        ['expired', 'O prazo para pagamento acabou.'],
        ['cancelled', 'Esta cobrança foi cancelada.'],
        ['refund_pending', 'A devolução do seu pagamento está em andamento.'],
        ['refunded', 'Seu pagamento foi devolvido.'],
    ] as const)(
        'describes the payment status %s in the screen subtitle',
        async (status, subtitle) => {
            mockFetchPayment.mockResolvedValue(payment({ status }));
            await render(<PaymentScreen />);

            expect(await screen.findByText(subtitle)).toBeTruthy();
            if (status !== 'pending') {
                expect(
                    screen.queryByText('Pague em até 15 minutos para garantir a sua vaga.')
                ).toBeNull();
            }
        }
    );

    it('shows the amount, the QR code and the countdown while the charge is open', async () => {
        mockFetchPayment.mockResolvedValue(payment());
        await render(<PaymentScreen />);

        expect(await screen.findByText('R$ 6,00')).toBeTruthy();
        expect(screen.getByLabelText('QR code PIX')).toBeTruthy();
        expect(screen.getByText(/Expira em 1[45]:\d\d/)).toBeTruthy();
        expect(mockFetchPayment).toHaveBeenCalledWith({}, 'req-1');
    });

    it('copies the PIX code', async () => {
        mockFetchPayment.mockResolvedValue(payment());
        await render(<PaymentScreen />);

        await fireEvent.press(await screen.findByRole('button', { name: 'Copiar código PIX' }));

        await waitFor(() => expect(mockSetString).toHaveBeenCalledWith('00020126pix-copy-paste'));
        expect(mockToastSuccess).toHaveBeenCalledWith('Código PIX copiado.');
    });

    it('confirms the payment when the next poll reports it as paid', async () => {
        jest.useFakeTimers();
        mockFetchPayment
            .mockResolvedValueOnce(payment())
            .mockResolvedValue(
                payment({ status: 'paid', pixCopyPaste: null, pixQrCodeImage: null })
            );
        await render(<PaymentScreen />);
        expect(await screen.findByText('R$ 6,00')).toBeTruthy();

        await act(async () => {
            await jest.advanceTimersByTimeAsync(5_000);
        });

        expect(
            await screen.findByText('Pagamento confirmado. Sua vaga está garantida.')
        ).toBeTruthy();
        expect(screen.queryByText('Sua vaga está garantida.')).toBeNull();
        expect(screen.queryByText('Pague em até 15 minutos para garantir a sua vaga.')).toBeNull();
        expect(screen.queryByLabelText('QR code PIX')).toBeNull();
    });

    it('shows the paid confirmation without repeating it in the subtitle', async () => {
        mockFetchPayment.mockResolvedValue(payment({ status: 'paid' }));
        await render(<PaymentScreen />);

        expect(
            await screen.findByText('Pagamento confirmado. Sua vaga está garantida.')
        ).toBeTruthy();
        expect(screen.queryByText('Sua vaga está garantida.')).toBeNull();
        expect(screen.queryByText('Pague em até 15 minutos para garantir a sua vaga.')).toBeNull();
    });

    it('tells the passenger when the charge expired and the seat was released', async () => {
        mockFetchPayment.mockResolvedValue(
            payment({ status: 'expired', pixCopyPaste: null, pixQrCodeImage: null })
        );
        await render(<PaymentScreen />);

        expect(await screen.findByText(/a vaga foi liberada/)).toBeTruthy();
        await fireEvent.press(screen.getByRole('button', { name: 'Ver minhas viagens' }));
        expect(mockReplace).toHaveBeenCalledWith('/corrida');
    });

    it('shows the error and retries', async () => {
        mockFetchPayment.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(payment());
        await render(<PaymentScreen />);

        await fireEvent.press(await screen.findByRole('button', { name: 'Tentar novamente' }));

        expect(await screen.findByText('R$ 6,00')).toBeTruthy();
    });

    it.each([
        [
            'refund_pending',
            'Estamos devolvendo o valor pago. O Asaas pode levar até 10 dias úteis.',
        ],
        ['refunded', 'O valor foi devolvido. O Asaas pode levar até 10 dias úteis para liquidar.'],
        ['cancelled', 'Esta cobrança foi cancelada junto com a solicitação.'],
    ] as const)('explains a charge that is %s, without the QR code', async (status, message) => {
        mockFetchPayment.mockResolvedValue(
            payment({ status, pixCopyPaste: null, pixQrCodeImage: null })
        );
        await render(<PaymentScreen />);

        expect(await screen.findByText(message)).toBeTruthy();
        expect(screen.queryByLabelText('QR code PIX')).toBeNull();
        expect(screen.queryByText(/Expira em/)).toBeNull();
        expect(screen.queryByRole('button', { name: 'Copiar código PIX' })).toBeNull();

        await fireEvent.press(screen.getByRole('button', { name: 'Ver minhas viagens' }));
        expect(mockReplace).toHaveBeenCalledWith('/corrida');
    });

    it('switches to the refund on its own when the ride is cancelled while the charge is open', async () => {
        jest.useFakeTimers();
        mockFetchPayment
            .mockResolvedValueOnce(payment())
            .mockResolvedValue(
                payment({ status: 'refund_pending', pixCopyPaste: null, pixQrCodeImage: null })
            );
        await render(<PaymentScreen />);
        expect(await screen.findByText('R$ 6,00')).toBeTruthy();

        await act(async () => {
            await jest.advanceTimersByTimeAsync(5_000);
        });

        expect(await screen.findByText(/Estamos devolvendo o valor pago/)).toBeTruthy();
        expect(screen.getByText('A devolução do seu pagamento está em andamento.')).toBeTruthy();
        expect(screen.queryByText('Pague em até 15 minutos para garantir a sua vaga.')).toBeNull();
        expect(screen.queryByLabelText('QR code PIX')).toBeNull();
    });

    it('stops checking the API once the charge is no longer open', async () => {
        jest.useFakeTimers();
        mockFetchPayment.mockResolvedValue(
            payment({ status: 'refunded', pixCopyPaste: null, pixQrCodeImage: null })
        );
        await render(<PaymentScreen />);
        expect(await screen.findByText(/O valor foi devolvido/)).toBeTruthy();
        mockFetchPayment.mockClear();

        await act(async () => {
            await jest.advanceTimersByTimeAsync(30_000);
        });

        expect(mockFetchPayment).not.toHaveBeenCalled();
    });

    it('keeps the QR code on screen when a background check fails', async () => {
        jest.useFakeTimers();
        mockFetchPayment.mockResolvedValueOnce(payment()).mockRejectedValue(new Error('offline'));
        await render(<PaymentScreen />);
        expect(await screen.findByText('R$ 6,00')).toBeTruthy();

        await act(async () => {
            await jest.advanceTimersByTimeAsync(5_000);
        });

        expect(screen.getByLabelText('QR code PIX')).toBeTruthy();
        expect(screen.queryByText('Não foi possível carregar o pagamento')).toBeNull();
    });

    it('counts down every second while the charge is open', async () => {
        jest.useFakeTimers({ now: new Date('2030-10-11T10:00:00.000Z') });
        mockFetchPayment.mockResolvedValue(payment({ expiresAt: '2030-10-11T10:15:00.000Z' }));
        await render(<PaymentScreen />);
        expect(await screen.findByText('Expira em 15:00')).toBeTruthy();

        await act(async () => {
            await jest.advanceTimersByTimeAsync(61_000);
        });

        expect(screen.getByText('Expira em 13:59')).toBeTruthy();
    });

    it('never shows a negative countdown when the time is over before the API notices', async () => {
        mockFetchPayment.mockResolvedValue(
            payment({ expiresAt: new Date(Date.now() - 60_000).toISOString() })
        );
        await render(<PaymentScreen />);

        expect(await screen.findByText('Expira em 00:00')).toBeTruthy();
    });

    it('warns when the PIX code cannot be copied', async () => {
        mockSetString.mockRejectedValue(new Error('clipboard unavailable'));
        mockFetchPayment.mockResolvedValue(payment());
        await render(<PaymentScreen />);

        await fireEvent.press(await screen.findByRole('button', { name: 'Copiar código PIX' }));

        await waitFor(() =>
            expect(mockToastError).toHaveBeenCalledWith('Não foi possível copiar o código.')
        );
        expect(mockToastSuccess).not.toHaveBeenCalled();
    });

    it('hides the QR code and the copy button that the API did not send', async () => {
        mockFetchPayment.mockResolvedValue(payment({ pixCopyPaste: null, pixQrCodeImage: null }));
        await render(<PaymentScreen />);

        expect(await screen.findByText('R$ 6,00')).toBeTruthy();
        expect(screen.queryByLabelText('QR code PIX')).toBeNull();
        expect(screen.queryByRole('button', { name: 'Copiar código PIX' })).toBeNull();
    });

    it('goes back to the trips from the open charge', async () => {
        mockFetchPayment.mockResolvedValue(payment());
        await render(<PaymentScreen />);

        await fireEvent.press(await screen.findByRole('button', { name: 'Voltar para viagens' }));

        expect(mockReplace).toHaveBeenCalledWith('/corrida');
    });

    it('lets the passenger leave the error screen', async () => {
        mockFetchPayment.mockRejectedValue(new Error('offline'));
        await render(<PaymentScreen />);

        await fireEvent.press(await screen.findByRole('button', { name: 'Voltar' }));

        expect(mockBack).toHaveBeenCalledTimes(1);
    });
});
