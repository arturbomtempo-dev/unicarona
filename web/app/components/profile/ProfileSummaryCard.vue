<script setup lang="ts">
import type { User } from '@/lib/users-api';
import { formatAverageRating, type RoleMetrics } from '@/lib/metrics-api';
import { KeyRound, Pencil, ShieldCheck, Star } from '@lucide/vue';

const props = defineProps<{ user: User; metrics?: RoleMetrics | null }>();
defineEmits<{ edit: []; changePassword: [] }>();

const stats = computed(() => [
    {
        label: 'Avaliação',
        value: props.metrics ? formatAverageRating(props.metrics.averageRating) : 'Indisponível',
        star: props.metrics?.averageRating != null,
    },
    {
        label: 'Caronas concluídas',
        value: props.metrics ? String(props.metrics.completedRides) : 'Indisponível',
        star: false,
    },
]);
</script>

<template>
    <section
        class="flex flex-col items-center gap-5 rounded-3xl p-6 text-center glass-card sm:p-8 xl:p-6 2xl:p-8"
        aria-labelledby="perfil-nome"
    >
        <UserAvatar
            :name="user.name"
            :avatar-url="user.avatarUrl"
            class="size-32 ring-4 ring-background"
            fallback-class="text-3xl"
        />
        <div class="flex flex-col gap-1">
            <h2 id="perfil-nome" class="text-2xl font-extrabold text-foreground">
                {{ user.name }}
            </h2>
            <p class="text-base text-muted-foreground">{{ user.university }}</p>
        </div>
        <Badge variant="success" class="gap-1.5 px-3 py-1 text-sm">
            <ShieldCheck class="size-4" aria-hidden="true" />
            Estudante verificado
        </Badge>
        <dl class="grid w-full grid-cols-2 gap-3">
            <div
                v-for="stat in stats"
                :key="stat.label"
                class="flex flex-col-reverse items-center justify-center gap-1 rounded-2xl bg-muted px-2 py-4 text-center"
            >
                <dt class="text-sm whitespace-nowrap text-muted-foreground">{{ stat.label }}</dt>
                <dd
                    class="flex min-h-7 flex-wrap items-center justify-center gap-1 text-base leading-tight font-extrabold text-foreground"
                >
                    {{ stat.value }}
                    <Star v-if="stat.star" class="size-4 fill-current" aria-hidden="true" />
                </dd>
            </div>
        </dl>
        <div class="grid w-full gap-3 sm:grid-cols-2">
            <Button variant="outline" size="lg" class="w-full" @click="$emit('edit')">
                <Pencil aria-hidden="true" />
                Editar perfil
            </Button>
            <Button variant="outline" size="lg" class="w-full" @click="$emit('changePassword')">
                <KeyRound aria-hidden="true" />
                Alterar senha
            </Button>
        </div>
    </section>
</template>
