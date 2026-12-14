<script setup lang="ts">
import { getErrorMessage } from '@/lib/api-client';
import {
    MAX_COMMENT_LENGTH,
    createRating,
    ratingTargetTitle,
    scoreLabel,
    validateRating,
    type Rating,
    type RatingTarget,
} from '@/lib/ratings-api';
import { LoaderCircle } from '@lucide/vue';
import { toast } from 'vue-sonner';

const props = defineProps<{ rideId: string; target: RatingTarget }>();
const emit = defineEmits<{ rated: [rating: Rating] }>();

const api = useApi();
const score = ref<number | null>(null);
const comment = ref('');
const error = ref<string | null>(null);
const submitting = ref(false);
const fieldId = `rating-comment-${props.rideId}-${props.target.user.id}`;

async function submit() {
    if (submitting.value) return;
    error.value = validateRating(score.value, comment.value);
    if (error.value || score.value === null) return;

    submitting.value = true;
    try {
        const rating = await createRating(api, props.rideId, {
            rateeId: props.target.user.id,
            score: score.value,
            comment: comment.value,
        });
        toast.success('Avaliação enviada. Obrigado!');
        emit('rated', rating);
    } catch (cause) {
        toast.error('Não foi possível enviar a avaliação.', {
            description: getErrorMessage(cause),
        });
    } finally {
        submitting.value = false;
    }
}
</script>

<template>
    <form
        class="flex flex-col gap-4 rounded-3xl p-5 glass-card"
        novalidate
        @submit.prevent="submit"
    >
        <div class="flex items-center gap-3">
            <UserAvatar :name="target.user.name" :avatar-url="target.user.avatarUrl" />
            <div class="flex min-w-0 flex-col">
                <p class="truncate text-base font-bold text-foreground">{{ target.user.name }}</p>
                <p class="text-sm text-muted-foreground">{{ ratingTargetTitle(target) }}</p>
            </div>
        </div>

        <div class="flex flex-col gap-1">
            <StarRating v-model="score" :label="`Nota para ${target.user.name}`" />
            <p class="px-1 text-sm text-muted-foreground" aria-live="polite">
                {{ score ? scoreLabel(score) : 'Clique nas estrelas para avaliar' }}
            </p>
        </div>

        <FormField :id="fieldId" label="Comentário (opcional)" :error="error ?? undefined">
            <Input
                :id="fieldId"
                v-model="comment"
                :maxlength="MAX_COMMENT_LENGTH"
                placeholder="Conte como foi a corrida"
                :disabled="submitting"
            />
        </FormField>

        <div>
            <Button type="submit" :disabled="submitting || score === null" :aria-busy="submitting">
                <LoaderCircle v-if="submitting" class="animate-spin" aria-hidden="true" />
                {{ submitting ? 'Enviando...' : 'Enviar avaliação' }}
            </Button>
        </div>
    </form>
</template>
