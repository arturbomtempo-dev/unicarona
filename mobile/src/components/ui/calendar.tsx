import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import {
    WEEKDAY_INITIALS,
    addMonths,
    compareMonths,
    isDayDisabled,
    formatLongDate,
    formatMonthYear,
    startOfDay,
    monthOf,
    isSameDay,
    buildMonth,
} from '@/lib/calendar';
import { cn } from '@/lib/cn';
import { text } from '@/theme/tokens';

export interface CalendarProps {
    value?: Date | null;
    onSelect: (date: Date) => void;
    min?: Date;
    max?: Date;
    today?: Date;
}

export function Calendar({ value, onSelect, min, max, today: todayProp }: CalendarProps) {
    const { colors } = useTheme();
    const today = todayProp ?? new Date();
    const [visibleMonth, setVisibleMonth] = useState(() => monthOf(value ?? today));

    const weeks = buildMonth(visibleMonth);
    const canGoBack = !min || compareMonths(visibleMonth, monthOf(min)) > 0;
    const canGoForward = !max || compareMonths(visibleMonth, monthOf(max)) < 0;
    const iconSize = text.xl.size;

    return (
        <View className="gap-3">
            <View className="flex-row items-center justify-between">
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Mês anterior"
                    disabled={!canGoBack}
                    onPress={() => setVisibleMonth((current) => addMonths(current, -1))}
                    className={cn(
                        'size-control-md items-center justify-center rounded-full active:bg-accent',
                        !canGoBack && 'opacity-40'
                    )}
                >
                    <ChevronLeft size={iconSize} color={colors.foreground} />
                </Pressable>
                <Text
                    variant="subtitle"
                    accessibilityRole="header"
                    accessibilityLiveRegion="polite"
                >
                    {formatMonthYear(visibleMonth)}
                </Text>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Próximo mês"
                    disabled={!canGoForward}
                    onPress={() => setVisibleMonth((current) => addMonths(current, 1))}
                    className={cn(
                        'size-control-md items-center justify-center rounded-full active:bg-accent',
                        !canGoForward && 'opacity-40'
                    )}
                >
                    <ChevronRight size={iconSize} color={colors.foreground} />
                </Pressable>
            </View>

            <View className="flex-row">
                {WEEKDAY_INITIALS.map((day, index) => (
                    <View key={index} className="flex-1 items-center py-1">
                        <Text variant="caption" tone="muted" className="font-bold">
                            {day}
                        </Text>
                    </View>
                ))}
            </View>

            <View className="gap-1">
                {weeks.map((week, weekIndex) => (
                    <View key={weekIndex} className="flex-row gap-1">
                        {week.map((day, dayIndex) => {
                            if (!day)
                                return <View key={dayIndex} className="h-control-md flex-1" />;

                            const selected = isSameDay(day, value);
                            const isToday = isSameDay(day, startOfDay(today));
                            const blocked = isDayDisabled(day, min, max);

                            return (
                                <Pressable
                                    key={dayIndex}
                                    accessibilityRole="button"
                                    accessibilityLabel={formatLongDate(day)}
                                    accessibilityState={{ selected, disabled: blocked }}
                                    disabled={blocked}
                                    onPress={() => onSelect(day)}
                                    className={cn(
                                        'h-control-md flex-1 items-center justify-center rounded-full',
                                        selected ? 'bg-primary' : 'active:bg-accent',
                                        !selected && isToday && 'border border-primary',
                                        blocked && 'opacity-40'
                                    )}
                                >
                                    <Text
                                        variant="label"
                                        className={
                                            selected
                                                ? 'text-primary-foreground'
                                                : isToday
                                                  ? 'text-primary'
                                                  : undefined
                                        }
                                    >
                                        {day.getDate()}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                ))}
            </View>
        </View>
    );
}
