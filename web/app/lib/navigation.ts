import { CarFront, CirclePlus, History, House, LayoutDashboard, User } from '@lucide/vue';

export type NavigationMode = 'both' | 'passenger' | 'driver';

export const navigationItems = [
    { to: '/inicio', label: 'Início', shortLabel: 'Início', icon: House, mode: 'both', dock: true },
    {
        to: '/caronas/nova',
        label: 'Oferecer carona',
        shortLabel: 'Oferecer',
        icon: CirclePlus,
        mode: 'driver',
        dock: true,
    },
    {
        to: '/caronas',
        label: 'Minhas caronas',
        shortLabel: 'Caronas',
        icon: CarFront,
        mode: 'driver',
        dock: true,
    },
    {
        to: '/painel',
        label: 'Resumo',
        shortLabel: 'Resumo',
        icon: LayoutDashboard,
        mode: 'both',
        dock: true,
    },
    {
        to: '/historico',
        label: 'Histórico',
        shortLabel: 'Histórico',
        icon: History,
        mode: 'both',
        dock: false,
    },
    { to: '/perfil', label: 'Perfil', shortLabel: 'Perfil', icon: User, mode: 'both', dock: true },
] as const;

export function visibleNavigation(offersRides: boolean) {
    const hidden: NavigationMode = offersRides ? 'passenger' : 'driver';
    return navigationItems.filter((item) => item.mode !== hidden);
}

export function dockNavigation(offersRides: boolean) {
    return visibleNavigation(offersRides).filter((item) => item.dock);
}
