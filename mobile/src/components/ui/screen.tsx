import type { ReactNode, Ref } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { cn } from '@/lib/cn';

import { Text } from './text';

export interface ScreenProps {
    title: string;
    description?: string;
    header?: ReactNode;
    children: ReactNode;
    fixed?: boolean;
    className?: string;
    scrollRef?: Ref<ScrollView>;
}

export function Screen({
    title,
    description,
    header,
    children,
    fixed,
    className,
    scrollRef,
}: ScreenProps) {
    const content = (
        <View className={cn('gap-6 px-4 py-6', className)}>
            {header ?? (
                <View className="gap-1">
                    <Text variant="title">{title}</Text>
                    {description ? <Text tone="muted">{description}</Text> : null}
                </View>
            )}
            {children}
        </View>
    );

    return (
        <SafeAreaView edges={['top']} className="flex-1 bg-background">
            {fixed ? (
                content
            ) : (
                <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled">
                    {content}
                </ScrollView>
            )}
        </SafeAreaView>
    );
}
