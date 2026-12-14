import { act, renderHook } from '@testing-library/react-native';

import { useGlide } from '../use-glide';

describe('useGlide', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('slides the car from the previous position to the new one', async () => {
        const start = { latitude: -19.95, longitude: -43.97 };
        const end = { latitude: -19.94, longitude: -43.96 };
        const { result, rerender } = await renderHook(
            ({ point }: { point: typeof start | null }) => useGlide(point),
            { initialProps: { point: start } }
        );
        await act(async () => {
            jest.advanceTimersByTime(50);
        });
        expect(result.current).toEqual(start);

        await rerender({ point: end });
        await act(async () => {
            jest.advanceTimersByTime(10_000);
        });

        expect(result.current?.latitude).toBeCloseTo(end.latitude, 6);
        expect(result.current?.longitude).toBeCloseTo(end.longitude, 6);
    });

    it('hides the car when there is no position', async () => {
        const { result } = await renderHook(() => useGlide(null));
        expect(result.current).toBeNull();
    });
});
