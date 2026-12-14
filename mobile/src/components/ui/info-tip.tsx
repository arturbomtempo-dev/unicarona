import { CircleHelp } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { shadow } from '@/theme/tokens';

import { Text } from './text';

const ICON_SIZE = 18;
const BUBBLE_GAP = 8;
const FALLBACK_TOP = 160;

export interface InfoTipProps {
    label: string;
    text: string;
}

export function InfoTip({ label, text }: InfoTipProps) {
    const { theme, colors } = useTheme();
    const anchor = useRef<View>(null);
    const [open, setOpen] = useState(false);
    const [top, setTop] = useState<number | null>(null);

    function show() {
        setOpen(true);
        anchor.current?.measureInWindow((_x, y, _width, height) => setTop(y + height + BUBBLE_GAP));
    }

    return (
        <>
            <Pressable
                ref={anchor}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ expanded: open }}
                hitSlop={12}
                onPress={show}
                className="size-6 items-center justify-center rounded-full active:bg-accent"
            >
                <CircleHelp size={ICON_SIZE} color={colors['muted-foreground']} />
            </Pressable>

            <Modal
                transparent
                animationType="fade"
                visible={open}
                onRequestClose={() => setOpen(false)}
            >
                <Pressable
                    accessibilityLabel="Fechar explicação"
                    onPress={() => setOpen(false)}
                    className="flex-1"
                >
                    <View
                        className="absolute left-6 right-6 rounded-2xl border border-border bg-popover p-4"
                        style={{
                            top: top ?? FALLBACK_TOP,
                            boxShadow: shadow['glass-dialog'][theme],
                        }}
                    >
                        <Text variant="caption">{text}</Text>
                    </View>
                </Pressable>
            </Modal>
        </>
    );
}
