<script setup lang="ts">
import { cn } from '@/lib/utils';
import { Camera, User } from '@lucide/vue';
import type { HTMLAttributes } from 'vue';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

const props = defineProps<{
    id?: string;
    error?: string;
    currentUrl?: string | null;
    class?: HTMLAttributes['class'];
}>();

const emit = defineEmits<{ invalid: [message: string]; removeCurrent: [] }>();

const file = defineModel<File | null>({ default: null });
const input = useTemplateRef<HTMLInputElement>('input');
const previewUrl = ref<string | null>(null);

watch(
    file,
    (current) => {
        if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
        previewUrl.value = current ? URL.createObjectURL(current) : null;
    },
    { immediate: true }
);

const shownUrl = computed(() => previewUrl.value ?? props.currentUrl ?? null);

function remove() {
    if (file.value) file.value = null;
    else emit('removeCurrent');
}

onBeforeUnmount(() => {
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
});

function choose(event: Event) {
    const target = event.target as HTMLInputElement;
    const selected = target.files?.[0];
    target.value = '';

    if (!selected) return;

    if (!ACCEPTED_TYPES.includes(selected.type)) {
        emit('invalid', 'Envie uma imagem JPG, PNG ou WebP.');
        return;
    }

    if (selected.size > MAX_BYTES) {
        emit('invalid', 'A foto de perfil deve ter no máximo 5 MB.');
        return;
    }

    file.value = selected;
}
</script>

<template>
    <div data-slot="avatar-picker" :class="cn('flex flex-col items-center gap-2', props.class)">
        <div class="relative">
            <button
                :id="id"
                type="button"
                class="group relative flex rounded-full focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                :aria-label="shownUrl ? 'Trocar foto de perfil' : 'Escolher foto de perfil'"
                :aria-describedby="error ? `${id}-error` : undefined"
                @click="input?.click()"
            >
                <span
                    :class="
                        cn(
                            'flex size-22 items-center justify-center overflow-hidden rounded-full bg-secondary shadow-glass-card ring-4 ring-background transition-opacity group-hover:opacity-90',
                            error && 'ring-destructive/40'
                        )
                    "
                >
                    <img v-if="shownUrl" :src="shownUrl" alt="" class="size-full object-cover" />
                    <User v-else class="size-8 text-primary" aria-hidden="true" />
                </span>
                <span
                    class="absolute -right-1 -bottom-1 flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-primary ring-4 ring-background transition-transform group-hover:scale-105"
                    aria-hidden="true"
                >
                    <Camera class="size-4" />
                </span>
            </button>
            <input
                ref="input"
                type="file"
                :accept="ACCEPTED_TYPES.join(',')"
                class="sr-only"
                tabindex="-1"
                aria-hidden="true"
                @change="choose"
            />
        </div>
        <button
            v-if="shownUrl"
            type="button"
            class="rounded-full px-3 text-xs font-bold text-muted-foreground hover:text-foreground"
            @click="remove"
        >
            Remover foto
        </button>
        <p
            v-if="error"
            :id="`${id}-error`"
            class="text-xs font-medium text-destructive"
            role="alert"
        >
            {{ error }}
        </p>
    </div>
</template>
