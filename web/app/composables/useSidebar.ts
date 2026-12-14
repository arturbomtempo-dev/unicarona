type SidebarState = 'expanded' | 'collapsed';

export function useSidebar() {
    const state = useCookie<SidebarState>('unicarona-sidebar', {
        default: () => 'expanded',
        maxAge: 60 * 60 * 24 * 365,
        sameSite: 'lax',
    });

    const collapsed = computed(() => state.value === 'collapsed');

    function toggle() {
        state.value = collapsed.value ? 'expanded' : 'collapsed';
    }

    return { collapsed, toggle };
}
