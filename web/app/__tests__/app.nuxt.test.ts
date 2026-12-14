import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { toast } from 'vue-sonner';

import App from '../app.vue';

const mounted: { unmount: () => void }[] = [];

async function openApp(route: string) {
    const app = await mountSuspended(App, { route, attachTo: document.body });
    mounted.push(app);
    await flushPromises();
    return app;
}

describe('app', () => {
    afterEach(() => {
        mounted.splice(0).forEach((app) => app.unmount());
        toast.dismiss();
    });

    it('renders the page of the route inside its layout', async () => {
        const app = await openApp('/design-system');

        expect(app.find('h1').text()).toBe('Design system');
    });

    it('shows the toasts at the top with a close button in Portuguese', async () => {
        await openApp('/design-system');

        toast.success('Conta criada.');
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 0));
        await flushPromises();

        const toaster = document.querySelector('[data-sonner-toaster]');
        expect(toaster?.getAttribute('data-y-position')).toBe('top');
        expect(toaster?.getAttribute('data-sonner-theme')).toMatch(/^(light|dark)$/);
        expect(document.body.textContent).toContain('Conta criada.');
        expect(document.querySelector('[aria-label="Fechar aviso"]')).not.toBeNull();
    });
});
