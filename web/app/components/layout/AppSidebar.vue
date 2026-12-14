<script setup lang="ts">
import { HOME_ROUTE } from '@/lib/auth-redirect';
import { visibleNavigation } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { Car, Palette, PanelLeftClose, PanelLeftOpen } from '@lucide/vue';

const config = useRuntimeConfig();
const { user } = useAuth();
const { collapsed, toggle } = useSidebar();

const items = computed(() => [
    ...visibleNavigation(user.value?.offersRides ?? false),
    ...(config.public.designSystemEnabled
        ? [{ to: '/design-system', label: 'Design system', icon: Palette }]
        : []),
]);

const itemClass = computed(() =>
    cn(
        'flex h-control-lg items-center gap-3 rounded-full text-base font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
        collapsed.value ? 'justify-center px-0' : 'px-4'
    )
);
const activeClass =
    'bg-primary-gradient font-bold text-primary-foreground shadow-primary hover:bg-primary-gradient hover:text-primary-foreground';
</script>

<template>
    <aside
        class="flex flex-col border-r border-border bg-card transition-[width] duration-200 ease-out"
        aria-label="Menu principal"
    >
        <TooltipProvider :delay-duration="200">
            <div
                class="flex items-center gap-2 px-3 py-4"
                :class="collapsed ? 'flex-col' : 'justify-between'"
            >
                <NuxtLink
                    v-if="!collapsed"
                    :to="HOME_ROUTE"
                    class="min-w-0 rounded-3xl py-2 pl-1"
                    aria-label="UniCarona, ir para o início"
                >
                    <BrandMark />
                </NuxtLink>

                <Tooltip>
                    <TooltipTrigger as-child>
                        <button
                            type="button"
                            class="group relative flex shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                            :class="collapsed ? 'size-12' : 'size-9'"
                            :aria-label="collapsed ? 'Abrir menu lateral' : 'Fechar menu lateral'"
                            :aria-expanded="!collapsed"
                            @click="toggle"
                        >
                            <template v-if="collapsed">
                                <span
                                    class="flex size-12 items-center justify-center rounded-full bg-primary-gradient text-primary-foreground shadow-primary transition-opacity group-hover:opacity-0 group-focus-visible:opacity-0"
                                    aria-hidden="true"
                                >
                                    <Car class="size-6" />
                                </span>
                                <PanelLeftOpen
                                    class="absolute size-5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                                    aria-hidden="true"
                                />
                            </template>
                            <PanelLeftClose v-else class="size-5" aria-hidden="true" />
                        </button>
                    </TooltipTrigger>
                    <TooltipContent :side="collapsed ? 'right' : 'bottom'">
                        {{ collapsed ? 'Abrir menu' : 'Fechar menu' }}
                    </TooltipContent>
                </Tooltip>
            </div>

            <div class="mx-4 border-t border-border" />

            <nav class="flex flex-col gap-2 p-4">
                <Tooltip v-for="item in items" :key="item.to" :disabled="!collapsed">
                    <TooltipTrigger as-child>
                        <NuxtLink
                            :to="item.to"
                            :class="itemClass"
                            :exact-active-class="activeClass"
                            :aria-label="collapsed ? item.label : undefined"
                        >
                            <component :is="item.icon" class="size-5 shrink-0" aria-hidden="true" />
                            <span v-if="!collapsed" class="truncate">{{ item.label }}</span>
                        </NuxtLink>
                    </TooltipTrigger>
                    <TooltipContent side="right">{{ item.label }}</TooltipContent>
                </Tooltip>
            </nav>

            <div
                v-if="user"
                class="mx-4 mt-auto flex items-center gap-3 border-t border-border py-5"
                :class="collapsed && 'flex-col'"
            >
                <UserAvatar :name="user.name" :avatar-url="user.avatarUrl" />
                <div v-if="!collapsed" class="min-w-0 flex-1">
                    <p class="truncate text-base font-bold text-foreground">{{ user.name }}</p>
                    <p class="truncate text-sm text-muted-foreground">
                        {{ user.offersRides ? 'Motorista' : 'Passageiro' }}
                    </p>
                </div>
                <SignOutButton compact />
            </div>
        </TooltipProvider>
    </aside>
</template>
