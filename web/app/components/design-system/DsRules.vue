<script setup lang="ts">
const recipes = [
    { need: 'Screen background', web: 'bg-background', mobile: 'bg-background' },
    { need: 'Primary text', web: 'text-foreground', mobile: 'text-foreground' },
    { need: 'Secondary text', web: 'text-muted-foreground', mobile: 'text-muted-foreground' },
    { need: 'Primary button', web: '<Button>', mobile: '<Button>' },
    { need: 'Glass card', web: 'glass-card', mobile: '<GlassCard>' },
    {
        need: 'Field or button height',
        web: 'h-control-lg or h-control-md',
        mobile: 'h-control-lg or h-control-md',
    },
    {
        need: 'Color on an icon or StatusBar',
        web: 'text-* class',
        mobile: 'import from src/theme/tokens.ts',
    },
];

const forbidden = [
    'Literal color: hex, rgb, rgba or hsl. Use the semantic classes.',
    'Arbitrary Tailwind value for color, font, spacing or size, such as text-[13px], p-[7px] or bg-[#fff].', // tokens-ok
    'Hand-written font family. Manrope is already the default font.',
    'Hand-written shadow or gradient. Use the tokens and the effect classes.',
    'Editing tokens.css, design-tokens.ts or the generated mobile files. Change tokens.json and run npm run tokens:build.',
];
</script>

<template>
    <div class="grid gap-6 md:grid-cols-2">
        <div class="flex flex-col gap-3 rounded-2xl p-4 glass-card">
            <h3 class="text-lg font-bold text-foreground">How to use: web and mobile</h3>
            <table class="w-full text-left text-xs">
                <thead class="text-muted-foreground">
                    <tr>
                        <th class="pb-2 font-bold">I need</th>
                        <th class="pb-2 font-bold">Web</th>
                        <th class="pb-2 font-bold">Mobile</th>
                    </tr>
                </thead>
                <tbody class="text-foreground">
                    <tr v-for="row in recipes" :key="row.need" class="border-t border-border">
                        <td class="py-2 pr-2">{{ row.need }}</td>
                        <td class="py-2 pr-2 font-bold">{{ row.web }}</td>
                        <td class="py-2 font-bold">{{ row.mobile }}</td>
                    </tr>
                </tbody>
            </table>
        </div>
        <div class="flex flex-col gap-3 rounded-2xl p-4 glass-card">
            <h3 class="text-lg font-bold text-foreground">Rules</h3>
            <p class="text-sm text-muted-foreground">
                The npm run lint:tokens command fails when it finds anything from this list.
            </p>
            <ul class="flex list-disc flex-col gap-2 pl-5 text-sm text-foreground">
                <li v-for="rule in forbidden" :key="rule">{{ rule }}</li>
            </ul>
        </div>
    </div>
</template>
