<script setup lang="ts">
import { designTokens } from '@/lib/design-tokens';

const { copied, copy } = useCopy();

const groups = computed(() => {
    const byGroup = new Map<
        string,
        { name: string; light: string; dark: string; description: string }[]
    >();
    for (const [name, token] of Object.entries(designTokens.color)) {
        const list = byGroup.get(token.group) ?? [];
        list.push({ name, light: token.light, dark: token.dark, description: token.description });
        byGroup.set(token.group, list);
    }
    return [...byGroup.entries()];
});
</script>

<template>
    <div class="flex flex-col gap-6">
        <div v-for="[group, tokens] in groups" :key="group" class="flex flex-col gap-3">
            <h3 class="text-lg font-bold text-foreground">{{ group }}</h3>
            <ul class="grid gap-3 md:grid-cols-2">
                <li
                    v-for="token in tokens"
                    :key="token.name"
                    class="flex flex-col gap-3 rounded-2xl p-4 glass-card"
                >
                    <div class="flex items-center gap-3">
                        <span
                            class="size-10 shrink-0 rounded-xl border border-border"
                            :style="{ backgroundColor: token.light }"
                            :title="`Light: ${token.light}`"
                        />
                        <span
                            class="size-10 shrink-0 rounded-xl border border-border"
                            :style="{ backgroundColor: token.dark }"
                            :title="`Dark: ${token.dark}`"
                        />
                        <div class="min-w-0">
                            <p class="truncate text-sm font-bold text-foreground">
                                {{ token.name }}
                            </p>
                            <p class="text-xs text-muted-foreground">
                                Light {{ token.light }}
                                <br />
                                Dark {{ token.dark }}
                            </p>
                        </div>
                    </div>
                    <p class="text-xs text-muted-foreground">{{ token.description }}</p>
                    <div class="flex flex-wrap gap-2">
                        <Button
                            v-for="className in [`bg-${token.name}`, `text-${token.name}`]"
                            :key="className"
                            variant="outline"
                            size="sm"
                            :aria-label="`Copy the class ${className}`"
                            @click="copy(className)"
                        >
                            {{ copied === className ? 'Copied' : className }}
                        </Button>
                    </div>
                </li>
            </ul>
        </div>
    </div>
</template>
