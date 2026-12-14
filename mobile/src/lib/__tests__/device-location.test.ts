import * as Location from 'expo-location';

import { requestLocationPermission } from '../device-location';

jest.mock('expo-location', () => ({
    PermissionStatus: { GRANTED: 'granted', DENIED: 'denied' },
    getForegroundPermissionsAsync: jest.fn(),
    requestForegroundPermissionsAsync: jest.fn(),
}));

const getPermission = jest.mocked(Location.getForegroundPermissionsAsync);
const request = jest.mocked(Location.requestForegroundPermissionsAsync);

describe('foreground location permission', () => {
    beforeEach(() => jest.clearAllMocks());

    it('does not prompt again when location is already granted', async () => {
        getPermission.mockResolvedValue({
            granted: true,
            canAskAgain: true,
            status: Location.PermissionStatus.GRANTED,
            expires: 'never',
        });
        expect(await requestLocationPermission()).toBe('granted');
        expect(request).not.toHaveBeenCalled();
    });

    it('allows a new explicit attempt after refusal', async () => {
        getPermission.mockResolvedValue({
            granted: false,
            canAskAgain: true,
            status: Location.PermissionStatus.DENIED,
            expires: 'never',
        });
        request.mockResolvedValueOnce({
            granted: false,
            canAskAgain: true,
            status: Location.PermissionStatus.DENIED,
            expires: 'never',
        });
        request.mockResolvedValueOnce({
            granted: true,
            canAskAgain: true,
            status: Location.PermissionStatus.GRANTED,
            expires: 'never',
        });
        expect(await requestLocationPermission()).toBe('denied');
        expect(await requestLocationPermission()).toBe('granted');
        expect(request).toHaveBeenCalledTimes(2);
    });

    it('returns blocked without prompting', async () => {
        getPermission.mockResolvedValue({
            granted: false,
            canAskAgain: false,
            status: Location.PermissionStatus.DENIED,
            expires: 'never',
        });
        expect(await requestLocationPermission()).toBe('blocked');
        expect(request).not.toHaveBeenCalled();
    });
});
