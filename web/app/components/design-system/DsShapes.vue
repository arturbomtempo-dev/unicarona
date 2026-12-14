<script setup lang="ts">
import { designTokens } from '@/lib/design-tokens';

const spacingSteps = designTokens.spacing.allowed;
const radii = Object.entries(designTokens.radius);
const sizes = Object.entries(designTokens.size);
const motions = Object.entries(designTokens.motion);
</script>

<template>
    <div class="grid gap-6 md:grid-cols-2">
        <div class="flex flex-col gap-3 rounded-2xl p-4 glass-card">
            <h3 class="text-lg font-bold text-foreground">Spacing</h3>
            <p class="text-xs text-muted-foreground">{{ designTokens.spacing.description }}</p>
            <ul class="flex flex-col gap-2">
                <li v-for="n in spacingSteps" :key="n" class="flex items-center gap-3">
                    <span class="w-16 shrink-0 text-xs text-muted-foreground"
                        >p-{{ n }} ({{ n * designTokens.spacing.base }} px)</span
                    >
                    <span
                        class="h-3 rounded-full bg-primary"
                        :style="{ width: `${n * designTokens.spacing.base}px` }"
                    />
                </li>
            </ul>
        </div>

        <div class="flex flex-col gap-3 rounded-2xl p-4 glass-card">
            <h3 class="text-lg font-bold text-foreground">Radii</h3>
            <ul class="grid grid-cols-3 gap-3">
                <li
                    v-for="[name, radius] in radii"
                    :key="name"
                    class="flex flex-col items-center gap-1"
                >
                    <span
                        class="size-16 border border-border bg-secondary"
                        :style="{ borderRadius: `${Math.min(radius.px, 32)}px` }"
                    />
                    <span class="text-xs text-muted-foreground">rounded-{{ name }}</span>
                    <span class="text-2xs text-muted-foreground">{{ radius.px }} px</span>
                </li>
            </ul>
        </div>

        <div class="flex flex-col gap-3 rounded-2xl p-4 glass-card">
            <h3 class="text-lg font-bold text-foreground">Control heights</h3>
            <ul class="flex flex-col gap-2">
                <li v-for="[name, size] in sizes" :key="name" class="text-sm text-foreground">
                    <span class="font-bold">{{ name }}</span> ({{ size.px }} px):
                    {{ size.description }}
                </li>
            </ul>
        </div>

        <div class="flex flex-col gap-3 rounded-2xl p-4 glass-card">
            <h3 class="text-lg font-bold text-foreground">Shadows and motion</h3>
            <div class="flex flex-wrap gap-4">
                <span
                    class="flex size-16 items-center justify-center rounded-2xl bg-card text-2xs shadow-primary"
                    >primary</span
                >
                <span
                    class="flex size-16 items-center justify-center rounded-2xl bg-card text-2xs shadow-glass-card"
                >
                    glass-card
                </span>
                <span
                    class="flex size-16 items-center justify-center rounded-2xl bg-card text-2xs shadow-bar-fill"
                    >bar-fill</span
                >
            </div>
            <ul class="flex flex-col gap-1">
                <li
                    v-for="[name, item] in motions"
                    :key="name"
                    class="text-xs text-muted-foreground"
                >
                    {{ name }} ({{ item.ms }} ms): {{ item.description }}
                </li>
            </ul>
        </div>
    </div>
</template>
