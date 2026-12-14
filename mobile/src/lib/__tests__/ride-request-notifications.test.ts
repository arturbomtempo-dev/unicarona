import { notificationRoute } from '../ride-request-notifications';

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));

const driver = { id: 'driver' };
const passenger = { id: 'passenger' };

describe('notificationRoute', () => {
    it.each(['requested', 'request_cancelled'])('opens incoming requests for %s', (type) => {
        expect(
            notificationRoute({ type, requestId: 'request', recipientId: 'driver' }, driver)
        ).toBe('/solicitacoes');
    });

    it.each(['seat_released', 'payment_confirmed'])('opens incoming requests for %s', (type) => {
        expect(
            notificationRoute({ type, requestId: 'request', recipientId: 'driver' }, driver)
        ).toBe('/solicitacoes');
    });

    it.each([
        'approved',
        'rejected',
        'ride_started',
        'ride_completed',
        'ride_cancelled_no_show',
        'ride_reminder',
    ])('opens passenger trips for %s requests', (type) => {
        expect(
            notificationRoute({ type, requestId: 'request', recipientId: 'passenger' }, passenger)
        ).toBe('/corrida');
    });

    it('ignores another account and malformed payloads', () => {
        expect(
            notificationRoute(
                { type: 'requested', requestId: 'request', recipientId: 'other' },
                driver
            )
        ).toBeNull();
        expect(notificationRoute(undefined, passenger)).toBeNull();
        expect(
            notificationRoute({ type: 'approved', recipientId: 'passenger' }, passenger)
        ).toBeNull();
        expect(
            notificationRoute(
                { type: 'unknown', requestId: 'request', recipientId: 'passenger' },
                passenger
            )
        ).toBeNull();
    });

    it.each(['requested', 'request_cancelled'])(
        'opens the relevant screen for %s after the account changes mode',
        (type) => {
            const changedMode = { id: 'driver', offersRides: false };
            expect(
                notificationRoute(
                    { type, requestId: 'request', recipientId: 'driver' },
                    changedMode
                )
            ).toBe('/solicitacoes');
        }
    );

    it('ignores a request cancellation addressed to another account', () => {
        expect(
            notificationRoute(
                { type: 'request_cancelled', requestId: 'request', recipientId: 'other' },
                driver
            )
        ).toBeNull();
    });
});
