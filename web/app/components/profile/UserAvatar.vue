<script setup lang="ts">
import { userInitials } from '@/lib/user-display';
import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'vue';

const props = defineProps<{
    name?: string;
    avatarUrl?: string | null;
    class?: HTMLAttributes['class'];
    fallbackClass?: HTMLAttributes['class'];
}>();
</script>

<template>
    <Avatar :class="cn('size-control-lg', props.class)">
        <AvatarImage v-if="avatarUrl" :src="avatarUrl" :alt="`Foto de ${name ?? 'perfil'}`" />
        <AvatarFallback
            :class="cn('bg-accent font-extrabold text-primary', props.fallbackClass)"
            :aria-label="name"
        >
            {{ userInitials(name) }}
        </AvatarFallback>
    </Avatar>
</template>
