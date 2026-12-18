<script setup lang="ts">
import { designTokens } from '@/lib/design-tokens';

definePageMeta({ auth: 'public' });

const config = useRuntimeConfig();

if (!config.public.designSystemEnabled) {
    throw createError({ statusCode: 404, statusMessage: 'Página não encontrada', fatal: true });
}

useHead({ title: 'Design system | UniCarona' });

const sections = [
    { id: 'colors', label: 'Colors' },
    { id: 'typography', label: 'Typography' },
    { id: 'shapes', label: 'Spacing and shapes' },
    { id: 'components', label: 'Components' },
    { id: 'usage', label: 'Usage and rules' },
];
</script>

<template>
    <div class="flex flex-col gap-10">
        <header class="flex flex-col gap-3">
            <h1 class="text-3xl font-extrabold text-foreground">Design system</h1>
            <p class="text-base text-muted-foreground">
                This page reads the design tokens ({{ designTokens.meta.version }}) and is never out
                of date with the code. {{ designTokens.meta.status }}.
            </p>
            <nav class="flex flex-wrap gap-2" aria-label="Page sections">
                <Button
                    v-for="section in sections"
                    :key="section.id"
                    as-child
                    variant="secondary"
                    size="sm"
                >
                    <a :href="`#${section.id}`">{{ section.label }}</a>
                </Button>
            </nav>
        </header>

        <DsSection
            id="colors"
            title="Colors"
            description="Each token with its value in the light and dark themes and the class to copy."
        >
            <DsColors />
        </DsSection>
        <DsSection
            id="typography"
            title="Typography"
            description="Manrope in every weight and the full scale."
        >
            <DsTypography />
        </DsSection>
        <DsSection
            id="shapes"
            title="Spacing and shapes"
            description="Allowed spacing, radii, heights, shadows and motion."
        >
            <DsShapes />
        </DsSection>
        <DsSection
            id="components"
            title="Components"
            description="The base components in the current theme. Use the toggle at the top to see the other one."
        >
            <DsComponents />
        </DsSection>
        <DsSection
            id="usage"
            title="Usage and rules"
            description="The class of each token on web and mobile and what is forbidden."
        >
            <DsRules />
        </DsSection>
    </div>
</template>
