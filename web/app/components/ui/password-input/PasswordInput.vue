<script setup lang="ts">
import { cn } from '@/lib/utils';
import { Eye, EyeOff } from '@lucide/vue';
import type { HTMLAttributes } from 'vue';

defineOptions({ inheritAttrs: false });

const props = defineProps<{ class?: HTMLAttributes['class'] }>();

const model = defineModel<string>({ default: '' });
const visible = ref(false);
</script>

<template>
    <div data-slot="password-input" :class="cn('relative', props.class)">
        <Input
            v-model="model"
            v-bind="$attrs"
            :type="visible ? 'text' : 'password'"
            class="pr-12"
        />
        <button
            type="button"
            class="absolute inset-y-0 right-1 my-auto flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            :aria-label="visible ? 'Ocultar senha' : 'Mostrar senha'"
            :aria-pressed="visible"
            @click="visible = !visible"
        >
            <EyeOff v-if="visible" class="size-5" aria-hidden="true" />
            <Eye v-else class="size-5" aria-hidden="true" />
        </button>
    </div>
</template>
