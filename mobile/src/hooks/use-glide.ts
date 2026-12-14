import { useEffect, useRef, useState } from 'react';

import type { LngLatPoint } from '@/lib/map-style';

const MIN_GLIDE_MS = 250;
const MAX_GLIDE_MS = 5_000;

export function useGlide(target: LngLatPoint | null): LngLatPoint | null {
    const [shown, setShown] = useState(target);
    const shownRef = useRef(target);
    const lastTargetAt = useRef(0);

    useEffect(() => {
        if (!target) return;
        const from = shownRef.current;
        const now = Date.now();
        const duration = Math.min(
            MAX_GLIDE_MS,
            Math.max(MIN_GLIDE_MS, lastTargetAt.current ? now - lastTargetAt.current : 0)
        );
        lastTargetAt.current = now;

        let frame = 0;
        const step = () => {
            const progress = from ? Math.min(1, (Date.now() - now) / duration) : 1;
            const point = from
                ? {
                      latitude: from.latitude + (target.latitude - from.latitude) * progress,
                      longitude: from.longitude + (target.longitude - from.longitude) * progress,
                  }
                : target;
            shownRef.current = point;
            setShown(point);
            if (progress < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [target]);

    return target ? shown : null;
}
