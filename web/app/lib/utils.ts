import type { ClassValue } from 'clsx';
import { clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const twMerge = extendTailwindMerge({
    extend: {
        theme: {
            radius: ['shell'],
            shadow: ['primary', 'device', 'glass-card', 'glass-dialog', 'bar-fill'],
            spacing: ['control-md', 'control-lg', 'control-xl'],
            container: ['shell'],
        },
    },
});

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}
