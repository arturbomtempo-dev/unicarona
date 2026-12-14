import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import AuthLayout from '../auth.vue';

describe('auth layout', () => {
    it('shows the brand panel, the way home, the theme switch and the form', async () => {
        const layout = await mountSuspended(AuthLayout, {
            route: '/login',
            slots: { default: () => h('form', { id: 'formulario' }) },
        });

        const panel = layout.find('aside');
        expect(panel.text()).toContain('Caronas seguras entre estudantes de BH.');
        expect(panel.text()).toContain('Divida o trajeto com colegas verificados.');
        expect(panel.find('img').attributes('alt')).toBe('');
        expect(layout.findAll('a[href="/"]')).toHaveLength(2);
        expect(layout.find('main #formulario').exists()).toBe(true);
        expect(layout.findComponent({ name: 'ThemeToggle' }).exists()).toBe(true);
    });
});
