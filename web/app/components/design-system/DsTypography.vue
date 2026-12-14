<script setup lang="ts">
import { designTokens } from '@/lib/design-tokens';

const weights = Object.entries(designTokens.font.weights);
const scale = Object.entries(designTokens.text);
</script>

<template>
    <div class="flex flex-col gap-6">
        <div class="flex flex-col gap-3 rounded-2xl p-4 glass-card">
            <h3 class="text-lg font-bold text-foreground">Family {{ designTokens.font.family }}</h3>
            <ul class="flex flex-col gap-2">
                <li
                    v-for="[name, weight] in weights"
                    :key="name"
                    class="flex flex-wrap items-baseline justify-between gap-2"
                    :style="{ fontWeight: weight.value }"
                >
                    <span class="text-xl text-foreground">Carona segura entre estudantes</span>
                    <span class="text-xs font-normal text-muted-foreground"
                        >{{ name }} ({{ weight.value }}), mobile: {{ weight.nativeFamily }}</span
                    >
                </li>
            </ul>
        </div>
        <div class="flex flex-col gap-3 rounded-2xl p-4 glass-card">
            <h3 class="text-lg font-bold text-foreground">Size scale</h3>
            <ul class="flex flex-col gap-3">
                <li v-for="[name, item] in scale" :key="name" class="flex flex-col gap-1">
                    <span
                        class="text-foreground"
                        :style="{ fontSize: `${item.size}px`, lineHeight: `${item.lineHeight}px` }"
                    >
                        Text in {{ name }}
                    </span>
                    <span class="text-xs text-muted-foreground">
                        text-{{ name }}: {{ item.size }} px with a line height of
                        {{ item.lineHeight }} px.
                        {{ item.description }}
                    </span>
                </li>
            </ul>
        </div>
    </div>
</template>
