import { CalendarDays, Pencil } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { RouteDots } from '@/components/rides/route-dots';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { formatDate, formatLongDate } from '@/lib/calendar';
import { cn } from '@/lib/cn';

export interface RideSearchSummaryProps {
    origin: string;
    destination: string;
    date: Date;
    onPress: () => void;
}

function Stop({ label, dotClassName }: { label: string; dotClassName: string }) {
    return (
        <View className="flex-row items-center gap-2">
            <View className={cn('size-2 rounded-full', dotClassName)} />
            <Text className="flex-1 font-bold" numberOfLines={1}>
                {label}
            </Text>
        </View>
    );
}

export function RideSearchSummary({ origin, destination, date, onPress }: RideSearchSummaryProps) {
    const { colors } = useTheme();

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Editar busca: de ${origin} para ${destination}, ${formatLongDate(date)}`}
            onPress={onPress}
            className="flex-row items-center gap-3 rounded-3xl border border-border bg-card p-4 active:bg-accent"
        >
            <View className="flex-1 gap-1.5">
                <View>
                    <Stop label={origin} dotClassName="bg-primary" />
                    <RouteDots className="w-2" />
                    <Stop label={destination} dotClassName="bg-success" />
                </View>
                <View className="flex-row items-center gap-2">
                    <CalendarDays size={14} color={colors['muted-foreground']} />
                    <Text variant="caption" tone="muted">
                        {formatDate(date)}
                    </Text>
                </View>
            </View>
            <View className="flex-row items-center gap-1.5 rounded-full bg-secondary px-3 py-2">
                <Pencil size={14} color={colors['secondary-foreground']} />
                <Text variant="caption" className="text-secondary-foreground font-bold">
                    Editar
                </Text>
            </View>
        </Pressable>
    );
}
