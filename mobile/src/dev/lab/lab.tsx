import { Text } from '@/components/ui/text';
import { LETTERS, indexForLetter, initialOf, letterAtPosition } from '@/dev/alphabet-index';
import { cn } from '@/lib/cn';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { components } from './registry';

export function Lab() {
    const [scrollView, setScrollView] = useState<ScrollView | null>(null);
    const [positions, setPositions] = useState<number[]>([]);
    const [barHeight, setBarHeight] = useState(0);
    const [activeLetter, setActiveLetter] = useState<string | null>(null);

    const present = useMemo(() => new Set(components.map((c) => initialOf(c.name))), []);

    function jumpTo(locationY: number) {
        const letter = letterAtPosition(locationY, barHeight);
        setActiveLetter(letter);
        const index = indexForLetter(components, letter);
        scrollView?.scrollTo({ y: positions[index] ?? 0, animated: false });
    }

    function savePosition(index: number, y: number) {
        setPositions((current) => {
            const next = [...current];
            next[index] = y;
            return next;
        });
    }

    const scrub = Gesture.Pan()
        .runOnJS(true)
        .minDistance(0)
        .onBegin((event) => jumpTo(event.y))
        .onUpdate((event) => jumpTo(event.y))
        .onFinalize(() => setActiveLetter(null));

    return (
        <View className="flex-1">
            <ScrollView
                ref={setScrollView}
                contentContainerClassName="gap-6 p-4 pr-12"
                keyboardShouldPersistTaps="handled"
            >
                <Text tone="muted">
                    Documentation and testing of the UI components: behavior, colors and
                    standardization in both themes.
                </Text>
                {components.map((item, index) => (
                    <View
                        key={item.name}
                        className="gap-3"
                        onLayout={(event) => savePosition(index, event.nativeEvent.layout.y)}
                    >
                        <View className="gap-1">
                            <Text variant="subtitle">{item.name}</Text>
                            <Text tone="muted">{item.description}</Text>
                            <View className="self-start rounded-xl bg-muted px-3 py-1">
                                <Text variant="caption">{item.usage}</Text>
                            </View>
                        </View>
                        <item.Demo />
                    </View>
                ))}
            </ScrollView>

            <GestureDetector gesture={scrub}>
                <View
                    onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)}
                    accessibilityLabel="Alphabetical component index"
                    className="absolute inset-y-4 right-1 w-8 rounded-full bg-card"
                >
                    {LETTERS.map((letter) => (
                        <View
                            key={letter}
                            pointerEvents="none"
                            className="flex-1 items-center justify-center"
                        >
                            <Text
                                className={cn(
                                    'text-3xs font-bold',
                                    present.has(letter)
                                        ? 'text-primary'
                                        : 'text-muted-foreground/50'
                                )}
                            >
                                {letter}
                            </Text>
                        </View>
                    ))}
                </View>
            </GestureDetector>

            {activeLetter ? (
                <View pointerEvents="none" className="absolute inset-y-0 right-12 justify-center">
                    <View className="size-control-xl items-center justify-center rounded-full bg-primary">
                        <Text variant="title" className="text-primary-foreground">
                            {activeLetter}
                        </Text>
                    </View>
                </View>
            ) : null}
        </View>
    );
}
