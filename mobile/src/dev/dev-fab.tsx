import { router, usePathname } from 'expo-router';
import { FlaskConical } from 'lucide-react-native';
import { View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/use-theme';
import { shadow, size, text } from '@/theme/tokens';

const FAB_SIZE = size['control-md'];
const INITIAL_MARGIN = 16;
const DRAG_THRESHOLD = 8;

function clamp(value: number, min: number, max: number) {
    'worklet';
    return Math.min(Math.max(value, min), max);
}

function openDevTools() {
    router.push('/dev');
}

export function DevFab() {
    const pathname = usePathname();
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const { theme, colors } = useTheme();

    const x = useSharedValue(width - FAB_SIZE - INITIAL_MARGIN);
    const y = useSharedValue(height * 0.6);
    const startX = useSharedValue(0);
    const startY = useSharedValue(0);

    const minX = insets.left;
    const maxX = width - FAB_SIZE - insets.right;
    const minY = insets.top;
    const maxY = height - FAB_SIZE - insets.bottom;

    const drag = Gesture.Pan()
        .minDistance(DRAG_THRESHOLD)
        .onStart(() => {
            startX.set(x.get());
            startY.set(y.get());
        })
        .onUpdate((event) => {
            x.set(clamp(startX.get() + event.translationX, minX, maxX));
            y.set(clamp(startY.get() + event.translationY, minY, maxY));
        });
    const tap = Gesture.Tap().runOnJS(true).onEnd(openDevTools);
    const gesture = Gesture.Exclusive(drag, tap);

    const positionStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: x.get() }, { translateY: y.get() }],
    }));

    if (pathname !== '/perfil') return null;

    return (
        <GestureDetector gesture={gesture}>
            <Animated.View
                accessibilityRole="button"
                accessibilityLabel="Open the design system and the component lab"
                style={[{ position: 'absolute', left: 0, top: 0 }, positionStyle]}
            >
                <View
                    className="size-control-md items-center justify-center rounded-full bg-primary"
                    style={{ boxShadow: shadow.primary[theme] }}
                >
                    <FlaskConical size={text.xl.size} color={colors['primary-foreground']} />
                </View>
            </Animated.View>
        </GestureDetector>
    );
}
