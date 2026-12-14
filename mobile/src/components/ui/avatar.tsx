import { cn } from '@/lib/cn';
import { userInitials } from '@/lib/user-display';
import { Image, View } from 'react-native';
import { Text } from './text';

export interface AvatarProps {
    name?: string;
    avatarUrl?: string | null;
    size?: number;
    className?: string;
    fallbackClassName?: string;
}

const DEFAULT_SIZE = 44;

export function Avatar({
    name,
    avatarUrl,
    size = DEFAULT_SIZE,
    className,
    fallbackClassName,
}: AvatarProps) {
    const style = { width: size, height: size };

    if (avatarUrl) {
        return (
            <Image
                source={{ uri: avatarUrl }}
                accessibilityLabel={`Foto de ${name ?? 'perfil'}`}
                accessibilityIgnoresInvertColors
                className={className}
                style={[style, { borderRadius: size / 2 }]}
            />
        );
    }

    return (
        <View
            accessibilityLabel={name}
            className={cn('items-center justify-center rounded-full bg-accent', className)}
            style={style}
        >
            <Text className={cn('text-primary font-extrabold', fallbackClassName)}>
                {userInitials(name)}
            </Text>
        </View>
    );
}
