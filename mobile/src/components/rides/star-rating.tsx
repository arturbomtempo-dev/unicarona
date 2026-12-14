import { Star } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { MAX_SCORE } from '@/lib/ratings-api';

export interface StarRatingProps {
    value: number | null;
    onChange?: (score: number) => void;
    size?: number;
    label?: string;
}

export function StarRating({ value, onChange, size = 36, label = 'Nota' }: StarRatingProps) {
    const { colors } = useTheme();
    const stars = Array.from({ length: MAX_SCORE }, (_, index) => index + 1);

    return (
        <View
            accessibilityRole="radiogroup"
            accessibilityLabel={label}
            className="flex-row items-center justify-center gap-2"
        >
            {stars.map((score) => {
                const filled = value !== null && score <= value;
                return (
                    <Pressable
                        key={score}
                        disabled={!onChange}
                        accessibilityRole="radio"
                        accessibilityLabel={`${score} ${score === 1 ? 'estrela' : 'estrelas'}`}
                        accessibilityState={{ checked: value === score, disabled: !onChange }}
                        hitSlop={4}
                        onPress={() => onChange?.(score)}
                    >
                        <Star
                            size={size}
                            color={filled ? colors.primary : colors['muted-foreground']}
                            fill={filled ? colors.primary : 'transparent'}
                        />
                    </Pressable>
                );
            })}
        </View>
    );
}
