<script setup lang="ts">
import { evaluatePassword } from '@/lib/password-strength';
import { cn } from '@/lib/utils';

const props = defineProps<{ password: string }>();

const BAR_COLORS = ['bg-destructive', 'bg-warning', 'bg-success'] as const;

const strength = computed(() => evaluatePassword(props.password));
</script>

<template>
    <div data-slot="password-strength" class="flex items-center gap-3 px-1">
        <div class="flex flex-1 gap-1.5" aria-hidden="true">
            <span
                v-for="(color, index) in BAR_COLORS"
                :key="color"
                :class="
                    cn(
                        'h-1.5 flex-1 rounded-full transition-colors',
                        strength.level > index ? color : 'bg-muted'
                    )
                "
            />
        </div>
        <span class="w-10 text-right text-2xs text-muted-foreground" aria-live="polite">
            <span class="sr-only">Força da senha: </span>{{ strength.label }}
        </span>
    </div>
</template>
