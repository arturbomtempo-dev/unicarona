import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h } from 'vue';

import LandingLayout from '../landing.vue';

type Layout = Awaited<ReturnType<typeof mountSuspended<typeof LandingLayout>>>;
const mounted: { unmount: () => void }[] = [];

async function openLayout(): Promise<Layout> {
    const layout = await mountSuspended(LandingLayout, {
        route: '/',
        slots: { default: () => h('p', { id: 'pagina' }, 'Conteúdo da página') },
        attachTo: document.body,
    });
    mounted.push(layout);
    await flushPromises();
    return layout;
}

const menuButton = (layout: Layout) =>
    layout.find('button[aria-controls="menu-da-pagina-inicial"]');
const menu = (layout: Layout) => layout.find('#menu-da-pagina-inicial');
const labels = (links: { text: () => string }[]) => links.map((link) => link.text());

describe('landing layout', () => {
    afterEach(() => {
        mounted.splice(0).forEach((layout) => layout.unmount());
        useRuntimeConfig().public.designSystemEnabled = true;
    });

    it('wraps the page with a skip link, the header and the footer', async () => {
        const layout = await openLayout();

        expect(layout.find('a[href="#conteudo"]').text()).toBe('Pular para o conteúdo');
        expect(layout.find('main#conteudo #pagina').text()).toBe('Conteúdo da página');
        expect(layout.find('header').exists()).toBe(true);
        expect(layout.find('footer').exists()).toBe(true);
    });

    it('links each section in the header and in the footer', async () => {
        const layout = await openLayout();
        const sections = ['Como funciona', 'Recursos', 'Preço', 'Segurança'];

        expect(labels(layout.findAll('nav[aria-label="Seções da página"] a'))).toEqual(sections);
        expect(
            layout
                .findAll('nav[aria-labelledby="rodape-navegacao"] a')
                .map((link) => link.attributes('href'))
        ).toEqual(['/#como-funciona', '/#recursos', '/#preco', '/#seguranca', '/design-system']);
    });

    it('opens and closes the mobile menu', async () => {
        const layout = await openLayout();
        expect(menu(layout).isVisible()).toBe(false);
        expect(menuButton(layout).attributes('aria-label')).toBe('Abrir menu');

        await menuButton(layout).trigger('click');

        expect(menu(layout).isVisible()).toBe(true);
        expect(menuButton(layout).attributes('aria-expanded')).toBe('true');
        expect(menuButton(layout).attributes('aria-label')).toBe('Fechar menu');
        expect(labels(menu(layout).findAll('a'))).toEqual([
            'Como funciona',
            'Recursos',
            'Preço',
            'Segurança',
            'Entrar',
            'Criar conta',
        ]);

        await menuButton(layout).trigger('click');
        expect(menu(layout).isVisible()).toBe(false);
    });

    it('closes the mobile menu with Esc', async () => {
        const layout = await openLayout();
        await menuButton(layout).trigger('click');

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await flushPromises();

        expect(menu(layout).isVisible()).toBe(false);
    });

    it('closes the mobile menu when a section is chosen', async () => {
        const layout = await openLayout();
        await menuButton(layout).trigger('click');

        await menu(layout).findAll('a')[2]!.trigger('click');
        await flushPromises();

        expect(menu(layout).isVisible()).toBe(false);
    });

    it('closes the mobile menu when the anchor changes', async () => {
        const layout = await openLayout();
        await menuButton(layout).trigger('click');

        await useRouter().push({ hash: '#seguranca' });
        await flushPromises();

        expect(menu(layout).isVisible()).toBe(false);
        await useRouter().push({ hash: '' });
    });

    it('hides the design system link when it is turned off', async () => {
        useRuntimeConfig().public.designSystemEnabled = false;
        const layout = await openLayout();

        expect(layout.find('footer a[href="/design-system"]').exists()).toBe(false);
    });

    it('shows the trust items and the current year in the footer', async () => {
        const layout = await openLayout();

        const footer = layout.find('footer').text();
        expect(footer).toContain('E-mail acadêmico verificado');
        expect(footer).toContain('Avaliações após cada corrida');
        expect(footer).toContain('Rastreamento em tempo real');
        expect(footer).toContain(`© ${new Date().getFullYear()} UniCarona`);
    });
});
