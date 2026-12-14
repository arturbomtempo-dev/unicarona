<script setup lang="ts">
const props = defineProps<{
    origin: string;
    destination: string;
    compact?: boolean;
    full?: boolean;
}>();

const stops = computed(() => [
    { kind: 'Origem', label: props.origin, dot: 'bg-primary', leadsToNext: true },
    { kind: 'Destino', label: props.destination, dot: 'bg-success', leadsToNext: false },
]);
</script>

<template>
    <span role="list" class="flex flex-col">
        <span v-for="stop in stops" :key="stop.kind" role="listitem" class="flex gap-3">
            <span class="flex w-3 shrink-0 flex-col items-center pt-1" aria-hidden="true">
                <span class="size-3 shrink-0 rounded-full" :class="stop.dot" />
                <span
                    v-if="stop.leadsToNext"
                    class="my-1 flex-1 border-l-2 border-dotted border-muted-foreground/40"
                />
            </span>
            <span
                class="flex min-w-0 flex-1 flex-col gap-0.5"
                :class="stop.leadsToNext && (compact ? 'pb-2' : 'pb-3')"
            >
                <span v-if="!compact" class="text-xs text-muted-foreground">{{ stop.kind }}</span>
                <span v-else class="sr-only">{{ stop.kind }}: </span>
                <span
                    class="text-sm font-bold text-foreground"
                    :class="full ? 'wrap-break-word' : 'line-clamp-2 wrap-break-word'"
                    :title="full ? undefined : stop.label"
                    >{{ stop.label }}</span
                >
            </span>
        </span>
    </span>
</template>
