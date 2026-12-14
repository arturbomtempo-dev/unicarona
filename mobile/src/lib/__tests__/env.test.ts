import { resolveApiUrl } from '../env';

describe('resolveApiUrl', () => {
    const emulatorUrl = 'http://10.0.2.2:8000/api';

    it('keeps the Android emulator address on Android', () => {
        expect(resolveApiUrl(emulatorUrl, 'android')).toBe(emulatorUrl);
    });

    it('uses localhost on the iOS simulator, where 10.0.2.2 does not exist', () => {
        expect(resolveApiUrl(emulatorUrl, 'ios')).toBe('http://localhost:8000/api');
    });

    it('does not touch other addresses', () => {
        expect(resolveApiUrl('http://192.168.0.30:8000/api', 'ios')).toBe(
            'http://192.168.0.30:8000/api'
        );
    });
});
