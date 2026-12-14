<script setup lang="ts">
import { CircleHelp } from '@lucide/vue';

defineProps<{ label: string }>();

const open = ref(false);
</script>

<template>
    <TooltipProvider :delay-duration="0">
        <Tooltip v-model:open="open" disable-closing-trigger>
            <TooltipTrigger as-child>
                <button
                    type="button"
                    :aria-label="label"
                    :aria-expanded="open"
                    class="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    @click="open = !open"
                >
                    <CircleHelp class="size-4" aria-hidden="true" />
                </button>
            </TooltipTrigger>
            <TooltipContent class="max-w-64 text-sm">
                <slot />
            </TooltipContent>
        </Tooltip>
    </TooltipProvider>
</template>
