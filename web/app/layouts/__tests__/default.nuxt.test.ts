import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';

import type { User } from '@/lib/users-api';
import DefaultLayout from '../default.vue';

const { currentUser } = await vi.hoisted(async () => {
    const { ref } = await import('vue');
    return { currentUser: ref<Partial<User> | null>(null) };
});

mockNuxtImport('useAuth', () => () => ({
    user: currentUser,
    signOut: vi.fn(),
    loadSession: () => Promise.resolve(currentUser.value),
}));

type Layout = Awaited<ReturnType<typeof mountSuspended<typeof DefaultLayout>>>;
const mounted: { unmount: () => void }[] = [];

async function openLayout(route = '/perfil'): Promise<Layout> {
    const layout = await mountSuspended(DefaultLayout, {
        route,
        slots: { default: () => h('p', { id: 'pagina' }, 'Conteúdo da página') },
        attachTo: document.body,
    });
    mounted.push(layout);
    await flushPromises();
    return layout;
}

const sidebar = (layout: Layout) => layout.find('aside[aria-label="Menu principal"]');
const toggleButton = (layout: Layout) => sidebar(layout).find('button[aria-expanded]');
const menuLinks = (layout: Layout) => sidebar(layout).findAll('nav a');

describe('default layout', () => {
    beforeEach(() => {
        currentUser.value = {
            id: 'u1',
            name: 'Rafael Teixeira',
            avatarUrl: null,
            offersRides: false,
        };
        useCookie('unicarona-sidebar').value = 'expanded';
    });

    afterEach(() => {
        mounted.splice(0).forEach((layout) => layout.unmount());
        useRuntimeConfig().public.designSystemEnabled = true;
    });

    it('wraps the page with a skip link, the brand in the header and the menus', async () => {
        const layout = await openLayout();

        expect(layout.find('a[href="#conteudo"]').text()).toBe('Pular para o conteúdo');
        expect(layout.find('main#conteudo #pagina').text()).toBe('Conteúdo da página');
        expect(layout.find('header a[aria-label="UniCarona, ir para o início"]').exists()).toBe(
            true
        );
        expect(sidebar(layout).exists()).toBe(true);
    });

    it('shows the person and the current mode at the bottom of the menu', async () => {
        const layout = await openLayout();

        expect(sidebar(layout).text()).toContain('Rafael Teixeira');
        expect(sidebar(layout).text()).toContain('Passageiro');

        currentUser.value = { ...currentUser.value, offersRides: true };
        await flushPromises();

        expect(sidebar(layout).text()).toContain('Motorista');
    });

    it('collapses the menu to icons with the names for screen readers, and opens it again', async () => {
        const layout = await openLayout();
        expect(toggleButton(layout).attributes('aria-label')).toBe('Fechar menu lateral');
        expect(menuLinks(layout)[0]!.attributes('aria-label')).toBeUndefined();

        await toggleButton(layout).trigger('click');

        expect(useCookie('unicarona-sidebar').value).toBe('collapsed');
        expect(toggleButton(layout).attributes('aria-expanded')).toBe('false');
        expect(toggleButton(layout).attributes('aria-label')).toBe('Abrir menu lateral');
        expect(menuLinks(layout).every((link) => link.attributes('aria-label'))).toBe(true);
        expect(sidebar(layout).find('nav span.truncate').exists()).toBe(false);
        expect(sidebar(layout).text()).not.toContain('Rafael Teixeira');

        await toggleButton(layout).trigger('click');

        expect(useCookie('unicarona-sidebar').value).toBe('expanded');
        expect(toggleButton(layout).attributes('aria-label')).toBe('Fechar menu lateral');
    });

    it('shows the name of a menu item in a tooltip while collapsed', async () => {
        useCookie('unicarona-sidebar').value = 'collapsed';
        const layout = await openLayout();

        await menuLinks(layout)[0]!.trigger('focus');
        await flushPromises();

        const tooltip = document.querySelector('[role="tooltip"]');
        expect(tooltip?.textContent).toBe(menuLinks(layout)[0]!.attributes('aria-label'));
    });

    it('explains the toggle in a tooltip', async () => {
        const layout = await openLayout();

        await toggleButton(layout).trigger('focus');
        await flushPromises();

        expect(document.querySelector('[role="tooltip"]')?.textContent).toBe('Fechar menu');
    });

    it('hides the design system item when it is turned off', async () => {
        useRuntimeConfig().public.designSystemEnabled = false;
        const layout = await openLayout();

        expect(sidebar(layout).find('a[href="/design-system"]').exists()).toBe(false);
    });

    it('hides the person area without a session', async () => {
        currentUser.value = null;
        const layout = await openLayout();

        expect(sidebar(layout).text()).not.toContain('Passageiro');
    });
});
