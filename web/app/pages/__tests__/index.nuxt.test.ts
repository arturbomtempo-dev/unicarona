import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import HomePage from '../index.vue';

async function openPage() {
    const page = await mountSuspended(HomePage, { route: '/' });
    await flushPromises();
    return page;
}

const plain = (text: string) => text.replace(/\u00a0/g, ' ');

describe('home page', () => {
    it('shows every section of the menu with its anchor', async () => {
        const page = await openPage();

        for (const id of ['como-funciona', 'recursos', 'preco', 'seguranca']) {
            expect(page.find(`section#${id}`).exists()).toBe(true);
        }
        expect(page.find('h1').exists()).toBe(true);
        expect(page.text()).toContain('PUC Minas');
        expect(page.text()).toContain('UFMG');
        expect(page.text()).toContain('CEFET-MG');
    });

    it('describes the page for search engines and link previews', async () => {
        await openPage();

        expect(document.title).toBe('UniCarona: caronas entre estudantes universitários');
        expect(document.querySelector('meta[property="og:locale"]')?.getAttribute('content')).toBe(
            'pt_BR'
        );
        expect(
            document.querySelector('meta[name="description"]')?.getAttribute('content')
        ).toContain('Caronas entre estudantes de Belo Horizonte');
    });

    it('computes the sample total from the fare and the fee', async () => {
        const page = await openPage();

        const pricing = plain(page.find('section#preco dl').text());
        expect(pricing).toContain('Preço fixo da carona');
        expect(pricing).toContain('R$ 5,01');
        expect(pricing).toContain('Taxa de conveniência');
        expect(pricing).toContain('R$ 0,99');
        expect(pricing).toContain('R$ 6,00');
    });

    it('shows the steps of each role in the how it works tabs', async () => {
        const page = await openPage();
        const section = () => page.find('section#como-funciona');
        const tabs = () => section().findAll('[role="tab"]');
        const visibleSteps = () =>
            section()
                .findAll('[role="tabpanel"]')
                .filter((panel) => panel.attributes('data-state') === 'active')
                .flatMap((panel) => panel.findAll('h3').map((title) => title.text()));

        expect(tabs().map((tab) => tab.text())).toHaveLength(2);
        const firstRole = visibleSteps();
        expect(firstRole[0]).toMatch(/^Passo 1: /);
        expect(firstRole).toHaveLength(4);

        const inactive = tabs().find((tab) => tab.attributes('data-state') !== 'active')!;
        await inactive.trigger('mousedown', { button: 0 });
        await flushPromises();

        const secondRole = visibleSteps();
        expect(secondRole).toHaveLength(4);
        expect(secondRole).not.toEqual(firstRole);
    });

    it('leads to the sign-up from the hero and from the call to action', async () => {
        const page = await openPage();

        expect(page.findAll('a[href="/cadastro"]')).toHaveLength(2);
        expect(page.find('a[href="/#como-funciona"]').text()).toBe('Ver como funciona');
    });
});
