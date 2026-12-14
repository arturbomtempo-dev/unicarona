<script setup lang="ts">
import { designTokens } from '@/lib/design-tokens';
import { cn } from '@/lib/utils';

type StatusKey = keyof typeof designTokens.status;

const props = defineProps<{ status: StatusKey; class?: string }>();

const info = computed(() => designTokens.status[props.status]);
</script>

<template>
    <span
        :class="
            cn(
                'inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-bold',
                info.classes,
                props.class
            )
        "
    >
        {{ info.label }}
    </span>
</template>
