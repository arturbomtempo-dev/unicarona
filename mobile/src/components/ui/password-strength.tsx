import { View } from 'react-native';

import { cn } from '@/lib/cn';
import { evaluatePassword } from '@/lib/password-strength';

import { Text } from './text';

const BAR_COLORS = ['bg-destructive', 'bg-warning', 'bg-success'] as const;

export function PasswordStrength({ password }: { password: string }) {
    const strength = evaluatePassword(password);
    return (
        <View
            className="flex-row items-center gap-3 px-1"
            accessibilityLabel={strength.label ? `Força da senha: ${strength.label}` : undefined}
            accessibilityLiveRegion="polite"
        >
            <View className="flex-1 flex-row gap-1.5">
                {BAR_COLORS.map((color, index) => (
                    <View
                        key={color}
                        className={cn(
                            'h-1.5 flex-1 rounded-full',
                            strength.level > index ? color : 'bg-muted'
                        )}
                    />
                ))}
            </View>
            <Text variant="caption" tone="muted" className="w-10 text-right text-2xs">
                {strength.label}
            </Text>
        </View>
    );
}
