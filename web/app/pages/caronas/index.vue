<script setup lang="ts">
import { Plus } from '@lucide/vue';

definePageMeta({ layout: false, headerHasTitle: true });
useHead({ title: 'Minhas caronas | UniCarona' });
</script>

<template>
    <PageShell
        title="Minhas caronas"
        description="Acompanhe, edite e cancele as caronas que você oferece."
    >
        <template #actions>
            <Button as-child class="hidden sm:inline-flex">
                <NuxtLink to="/caronas/nova"><Plus aria-hidden="true" />Nova carona</NuxtLink>
            </Button>
        </template>
        <div class="grid items-start gap-8 lg:grid-cols-3">
            <PublishedRides
                class="lg:col-span-2"
                wide
                empty-description="Use Oferecer carona para publicar seu trajeto."
            />
            <aside class="lg:sticky lg:top-28">
                <PendingRatings target-role="passenger" />
            </aside>
        </div>
    </PageShell>
</template>
