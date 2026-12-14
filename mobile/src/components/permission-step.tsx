import { AuthHeading } from '@/components/auth-heading';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { ChevronLeft, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const ICON_SIZE = 30;

export interface PermissionStepMessage {
    text: string;
    tone: 'success' | 'danger';
}

export interface PermissionStepProps {
    icon: LucideIcon;
    eyebrow: string;
    title: string;
    description: string;
    message?: PermissionStepMessage | null;
    onBack?: () => void;
    children: ReactNode;
}

export function PermissionStep({
    icon: Icon,
    eyebrow,
    title,
    description,
    message,
    onBack,
    children,
}: PermissionStepProps) {
    const { colors } = useTheme();

    return (
        <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
            {onBack ? (
                <View className="flex-row items-center px-2 pt-2">
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Voltar"
                        hitSlop={8}
                        onPress={onBack}
                        className="size-11 items-center justify-center rounded-full active:bg-accent"
                    >
                        <ChevronLeft size={24} color={colors.foreground} />
                    </Pressable>
                </View>
            ) : null}

            <ScrollView contentContainerClassName="grow gap-8 px-6 pb-8 pt-6">
                <View className="size-16 items-center justify-center rounded-full bg-accent">
                    <Icon size={ICON_SIZE} color={colors.primary} />
                </View>

                <AuthHeading eyebrow={eyebrow} title={title} description={description} />

                {message ? (
                    <Text tone={message.tone} accessibilityLiveRegion="polite">
                        {message.text}
                    </Text>
                ) : null}

                <View className="mt-auto gap-3">{children}</View>
            </ScrollView>
        </SafeAreaView>
    );
}

export interface PermissionSkipProps {
    label: string;
    disabled?: boolean;
    onPress: () => void;
}

export function PermissionSkip({ label, disabled, onPress }: PermissionSkipProps) {
    return (
        <Pressable
            accessibilityRole="button"
            hitSlop={8}
            disabled={disabled}
            onPress={onPress}
            className="self-center rounded-full px-3 py-2 active:bg-accent"
        >
            <Text variant="label" tone="primary" className="font-medium">
                {label}
            </Text>
        </Pressable>
    );
}
