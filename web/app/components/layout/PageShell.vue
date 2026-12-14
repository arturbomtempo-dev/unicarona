<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue';

defineProps<{
    title: string;
    description?: string;
    backTo?: string;
    backLabel?: string;
}>();
</script>

<template>
    <NuxtLayout name="default">
        <template #header>
            <slot name="header">
                <Button
                    v-if="backTo"
                    as-child
                    variant="ghost"
                    size="icon"
                    class="-ml-2 shrink-0 rounded-full"
                >
                    <NuxtLink :to="backTo" :aria-label="backLabel ?? 'Voltar'"
                        ><ArrowLeft aria-hidden="true"
                    /></NuxtLink>
                </Button>
                <div class="flex min-w-0 flex-col gap-0.5">
                    <h1 class="truncate text-lg font-extrabold text-foreground lg:text-2xl">
                        {{ title }}
                    </h1>
                    <p
                        v-if="description"
                        class="hidden truncate text-sm text-muted-foreground sm:block lg:text-base"
                    >
                        {{ description }}
                    </p>
                </div>
                <div class="ml-auto flex shrink-0 items-center gap-2">
                    <slot name="actions" />
                    <ThemeToggle />
                </div>
            </slot>
        </template>

        <div class="flex flex-col gap-6">
            <p v-if="description" class="-mt-2 text-sm text-muted-foreground sm:hidden">
                {{ description }}
            </p>
            <slot />
        </div>
    </NuxtLayout>
</template>
