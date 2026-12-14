import { View } from 'react-native';

import { Text } from '@/components/ui/text';

export interface AuthHeadingProps {
    eyebrow: string;
    title: string;
    description: string;
}

export function AuthHeading({ eyebrow, title, description }: AuthHeadingProps) {
    return (
        <View className="gap-2">
            <Text variant="label" tone="primary">
                {eyebrow}
            </Text>
            <Text variant="title">{title}</Text>
            <Text tone="muted">{description}</Text>
        </View>
    );
}
