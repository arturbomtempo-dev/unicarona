import { View } from 'react-native';

import { cn } from '@/lib/cn';

const DOTS = ['first', 'second', 'third', 'fourth'];

export function RouteDots({ className }: { className?: string }) {
    return (
        <View className={cn('items-center gap-1 py-1', className)}>
            {DOTS.map((dot) => (
                <View key={dot} className="size-1 rounded-full bg-muted-foreground/50" />
            ))}
        </View>
    );
}
