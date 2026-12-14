import type { VariantProps } from 'class-variance-authority';
import { cva } from 'class-variance-authority';

export { default as Button } from './Button.vue';

export const buttonVariants = cva(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-sm font-bold whitespace-nowrap transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    {
        variants: {
            variant: {
                default: 'bg-primary text-primary-foreground shadow-primary hover:bg-primary/90',
                gradient:
                    'bg-primary-gradient text-primary-foreground shadow-primary hover:opacity-90',
                destructive:
                    'bg-destructive text-destructive-foreground hover:bg-destructive/90 focus-visible:ring-destructive/30',
                outline:
                    'border border-input bg-card text-foreground hover:bg-accent hover:text-accent-foreground',
                secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
                ghost: 'text-foreground hover:bg-accent hover:text-accent-foreground',
                link: 'text-primary underline-offset-4 hover:underline',
                inverse:
                    'bg-primary-foreground text-primary shadow-primary hover:bg-primary-foreground/90',
            },
            size: {
                default: 'h-control-md px-5 has-[>svg]:px-4',
                sm: 'h-10 gap-1.5 px-4 has-[>svg]:px-3',
                lg: 'h-control-lg px-6 text-base has-[>svg]:px-5',
                xl: 'h-control-xl px-8 text-base has-[>svg]:px-6',
                icon: 'size-control-md',
                'icon-sm': 'size-10',
                'icon-lg': 'size-control-lg',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    }
);
export type ButtonVariants = VariantProps<typeof buttonVariants>;
