import { useState, type Ref } from 'react';
import { TextInput, type TextInputProps } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/cn';

export type InputProps = TextInputProps & {
    className?: string;
    invalid?: boolean;
    ref?: Ref<TextInput>;
};

export function Input({ className, invalid, onFocus, onBlur, ...props }: InputProps) {
    const { colors } = useTheme();
    const [focused, setFocused] = useState(false);
    return (
        <TextInput
            placeholderTextColor={colors['muted-foreground']}
            accessibilityState={{ disabled: props.editable === false }}
            aria-invalid={invalid}
            className={cn(
                'h-control-lg rounded-full border border-input bg-card px-4 text-base text-foreground font-medium',
                focused && 'border-primary',
                invalid && 'border-destructive',
                props.editable === false && 'opacity-60',
                className
            )}
            onFocus={(event) => {
                setFocused(true);
                onFocus?.(event);
            }}
            onBlur={(event) => {
                setFocused(false);
                onBlur?.(event);
            }}
            {...props}
        />
    );
}
