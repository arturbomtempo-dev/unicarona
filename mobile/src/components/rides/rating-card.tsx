import { useState } from 'react';
import { View } from 'react-native';

import { StarRating } from '@/components/rides/star-rating';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import {
    MAX_COMMENT_LENGTH,
    ratingTargetTitle,
    scoreLabel,
    validateRating,
    type RatingInput,
    type RatingTarget,
} from '@/lib/ratings-api';

export interface RatingCardProps {
    target: RatingTarget;
    onSubmit: (input: RatingInput) => Promise<void>;
}

export function RatingCard({ target, onSubmit }: RatingCardProps) {
    const [score, setScore] = useState<number | null>(null);
    const [comment, setComment] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const done = target.rating;

    async function submit() {
        const problem = validateRating(score, comment);
        setError(problem);
        if (problem || score === null) return;
        setSubmitting(true);
        try {
            await onSubmit({ rateeId: target.user.id, score, comment });
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <Card className="gap-4">
            <View className="flex-row items-center gap-3">
                <Avatar name={target.user.name} avatarUrl={target.user.avatarUrl} size={48} />
                <View className="flex-1 gap-0.5">
                    <Text className="font-bold" numberOfLines={1}>
                        {target.user.name}
                    </Text>
                    <Text variant="caption" tone="muted" numberOfLines={1}>
                        {done ? 'Avaliação enviada' : ratingTargetTitle(target)}
                    </Text>
                </View>
            </View>

            {done ? (
                <View className="gap-2">
                    <StarRating value={done.score} label={`Nota dada: ${done.score}`} size={28} />
                    {done.comment ? <Text tone="muted">{done.comment}</Text> : null}
                </View>
            ) : (
                <>
                    <View className="gap-1">
                        <StarRating value={score} onChange={setScore} />
                        <Text variant="caption" tone="muted" className="text-center">
                            {score ? scoreLabel(score) : 'Toque nas estrelas para avaliar'}
                        </Text>
                    </View>
                    <FormField label="Comentário (opcional)" error={error ?? undefined}>
                        <Input
                            value={comment}
                            onChangeText={setComment}
                            placeholder="Conte como foi a corrida"
                            maxLength={MAX_COMMENT_LENGTH}
                            multiline
                            className="h-24 rounded-2xl py-3"
                            textAlignVertical="top"
                            accessibilityLabel="Comentário"
                        />
                    </FormField>
                    <Button label="Enviar avaliação" loading={submitting} onPress={submit} />
                </>
            )}
        </Card>
    );
}
