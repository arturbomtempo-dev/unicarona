import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/cn';

import { Input, type InputProps } from './input';

const ICON_SIZE = 20;
const TOUCH_SLOP = 8;

export type PasswordInputProps = Omit<InputProps, 'secureTextEntry'>;

export function PasswordInput({ className, ...props }: PasswordInputProps) {
    const { colors } = useTheme();
    const [visible, setVisible] = useState(false);
    const Icon = visible ? EyeOff : Eye;

    return (
        <View className="justify-center">
            <Input
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                {...props}
                secureTextEntry={!visible}
                className={cn('pr-14', className)}
            />
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={visible ? 'Ocultar senha' : 'Mostrar senha'}
                hitSlop={TOUCH_SLOP}
                disabled={props.editable === false}
                onPress={() => setVisible((current) => !current)}
                className="absolute right-1 size-control-md items-center justify-center rounded-full active:bg-accent"
            >
                <Icon size={ICON_SIZE} color={colors.foreground} />
            </Pressable>
        </View>
    );
}
