import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { formatDate, formatLongDate, startOfDay } from '@/lib/calendar';
import { cn } from '@/lib/cn';
import { shadow, text } from '@/theme/tokens';

export interface DatePickerProps {
    value: Date | null;
    onChange: (date: Date) => void;
    placeholder?: string;
    label?: string;
    min?: Date;
    max?: Date;
    today?: Date;
    invalid?: boolean;
}

export function DatePicker({
    value,
    onChange,
    placeholder = 'Escolha uma data',
    label = 'Data',
    min,
    max,
    today: todayProp,
    invalid,
}: DatePickerProps) {
    const { theme, colors } = useTheme();
    const [open, setOpen] = useState(false);
    const today = todayProp ?? new Date();
    const minDate = min ?? startOfDay(today);

    return (
        <>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                    value ? `${label}: ${formatLongDate(value)}` : `${label}: ${placeholder}`
                }
                onPress={() => setOpen(true)}
                className={cn(
                    'h-control-lg flex-row items-center gap-3 rounded-full border border-input bg-card px-4 active:bg-accent',
                    invalid && 'border-destructive'
                )}
            >
                <CalendarDays size={text.base.size} color={colors['muted-foreground']} />
                <Text
                    className={
                        value ? 'flex-1 font-medium' : 'flex-1 text-muted-foreground font-medium'
                    }
                >
                    {value ? formatDate(value) : placeholder}
                </Text>
            </Pressable>

            <Modal
                transparent
                animationType="fade"
                visible={open}
                onRequestClose={() => setOpen(false)}
            >
                <Pressable
                    accessibilityLabel="Fechar calendário"
                    onPress={() => setOpen(false)}
                    className="flex-1 items-center justify-center bg-scrim p-4"
                >
                    <Pressable
                        accessible={false}
                        className="w-full max-w-shell gap-4 rounded-3xl border border-border bg-popover p-4"
                        style={{ boxShadow: shadow['glass-dialog'][theme] }}
                    >
                        <Calendar
                            value={value}
                            min={minDate}
                            max={max}
                            today={today}
                            onSelect={(date) => {
                                onChange(date);
                                setOpen(false);
                            }}
                        />
                        <View className="flex-row gap-2">
                            <Button
                                label="Hoje"
                                variant="secondary"
                                size="sm"
                                className="flex-1"
                                onPress={() => {
                                    onChange(startOfDay(today));
                                    setOpen(false);
                                }}
                            />
                            <Button
                                label="Cancelar"
                                variant="ghost"
                                size="sm"
                                className="flex-1"
                                onPress={() => setOpen(false)}
                            />
                        </View>
                    </Pressable>
                </Pressable>
            </Modal>
        </>
    );
}
