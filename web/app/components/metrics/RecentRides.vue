<script setup lang="ts">
import { recentRideHistory, type RideHistoryState } from '@/lib/ride-history';
import type { RideHistoryEntry, RideHistoryRole } from '@/lib/rides-api';

const props = defineProps<{ state: RideHistoryState; role: RideHistoryRole }>();
defineEmits<{ open: [ride: RideHistoryEntry]; retry: [] }>();

const recent = computed(() =>
    props.state.phase === 'done' ? recentRideHistory(props.state.rides, props.role) : null
);
</script>

<template>
    <section class="flex flex-col gap-3" aria-labelledby="viagens-recentes">
        <div class="flex items-center justify-between gap-3">
            <h2 id="viagens-recentes" class="text-xl font-extrabold text-foreground">
                Viagens recentes
            </h2>
            <Button v-if="recent?.hasMore" as-child variant="ghost" class="px-3 text-primary">
                <NuxtLink to="/historico">Ver mais</NuxtLink>
            </Button>
        </div>
        <LoadingState v-if="state.phase === 'loading'" label="Carregando viagens recentes..." />
        <LoadError
            v-else-if="state.phase === 'error'"
            title="Não foi possível carregar suas viagens recentes"
            :message="state.message"
            @retry="$emit('retry')"
        />
        <ul v-else-if="recent?.rides.length" class="flex flex-col gap-3">
            <li v-for="ride in recent.rides" :key="ride.id" class="min-w-0">
                <RideHistoryCard :ride="ride" @open="$emit('open', $event)" />
            </li>
        </ul>
        <p v-else class="text-sm text-muted-foreground">
            {{
                role === 'driver'
                    ? 'Suas caronas oferecidas aparecerão aqui depois de concluídas.'
                    : 'Suas viagens como passageiro aparecerão aqui depois de concluídas.'
            }}
        </p>
    </section>
</template>
