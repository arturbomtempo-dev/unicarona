import { afterEach, describe, expect, it, vi } from 'vitest';

import { useCopy } from '../useCopy';

function stubClipboard(clipboard: { writeText: (text: string) => Promise<void> } | undefined) {
    Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });
}

describe('useCopy', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('copies the text and marks it as copied for a moment', async () => {
        vi.useFakeTimers();
        const writeText = vi.fn().mockResolvedValue(undefined);
        stubClipboard({ writeText });
        const { copied, copy } = useCopy();

        await copy('#7c3aed');

        expect(writeText).toHaveBeenCalledWith('#7c3aed');
        expect(copied.value).toBe('#7c3aed');
        vi.advanceTimersByTime(1500);
        expect(copied.value).toBeNull();
    });

    it('keeps the mark of a newer copy when the older one expires', async () => {
        vi.useFakeTimers();
        stubClipboard({ writeText: vi.fn().mockResolvedValue(undefined) });
        const { copied, copy } = useCopy();

        await copy('#7c3aed');
        vi.advanceTimersByTime(1000);
        await copy('#16a34a');
        vi.advanceTimersByTime(500);

        expect(copied.value).toBe('#16a34a');
    });

    it('does nothing when the browser refuses the clipboard', async () => {
        stubClipboard({ writeText: vi.fn().mockRejectedValue(new Error('NotAllowedError')) });
        const { copied, copy } = useCopy();

        await expect(copy('#7c3aed')).resolves.toBeUndefined();

        expect(copied.value).toBeNull();
    });

    it('does nothing when the page has no clipboard, as outside HTTPS', async () => {
        stubClipboard(undefined);
        const { copied, copy } = useCopy();

        await expect(copy('#7c3aed')).resolves.toBeUndefined();

        expect(copied.value).toBeNull();
    });
});
