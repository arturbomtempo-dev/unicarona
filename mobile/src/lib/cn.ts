import type { ClassValue } from 'clsx';
import { clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const twMerge = extendTailwindMerge({
    extend: {
        classGroups: {
            'font-size': [{ text: ['3xs', '2xs'] }],
        },
        theme: {
            radius: ['shell'],
            spacing: ['control-md', 'control-lg', 'control-xl'],
        },
    },
});

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}
