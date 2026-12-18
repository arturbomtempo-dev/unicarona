import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { designTokens } from '@/lib/design-tokens';
import DesignSystemPage from '../index.vue';

const { notFound } = vi.hoisted(() => ({ notFound: vi.fn() }));

mockNuxtImport('createError', (original) => (input: Parameters<typeof original>[0]) => {
    notFound(input);
    return original(input);
});

type Page = Awaited<ReturnType<typeof mountSuspended<typeof DesignSystemPage>>>;
const mounted: { unmount: () => void }[] = [];

async function openPage(): Promise<Page> {
    const page = await mountSuspended(DesignSystemPage, {
        route: '/design-system',
        attachTo: document.body,
    });
    mounted.push(page);
    await flushPromises();
    return page;
}

function buttonNamed(page: Page, name: string) {
    return page.findAll('button').find((button) => button.text() === name)!;
}

describe('design system page', () => {
    beforeEach(() => {
        Object.defineProperty(navigator, 'clipboard', {
            value: { writeText: vi.fn().mockResolvedValue(undefined) },
            configurable: true,
        });
        vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:avatar-preview');
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    });

    afterEach(() => {
        mounted.splice(0).forEach((page) => page.unmount());
        vi.restoreAllMocks();
        vi.useRealTimers();
        useRuntimeConfig().public.designSystemEnabled = true;
    });

    it('links each section and reads the version of the tokens', async () => {
        const page = await openPage();

        expect(page.find('h1').text()).toBe('Design system');
        expect(page.text()).toContain(`design tokens (${designTokens.meta.version})`);
        expect(
            page
                .findAll('nav[aria-label="Page sections"] a')
                .map((link) => [link.attributes('href'), link.text()])
        ).toEqual([
            ['#colors', 'Colors'],
            ['#typography', 'Typography'],
            ['#shapes', 'Spacing and shapes'],
            ['#components', 'Components'],
            ['#usage', 'Usage and rules'],
        ]);
        for (const id of ['colors', 'typography', 'shapes', 'components', 'usage']) {
            expect(page.find(`#${id}`).exists()).toBe(true);
        }
    });

    it('lists every color token with its light and dark values', async () => {
        const page = await openPage();

        const colors = page.find('#colors').text();
        for (const [name, token] of Object.entries(designTokens.color)) {
            expect(colors).toContain(name);
            expect(colors).toContain(`Light ${token.light}`);
        }
    });

    it('copies the class of a color and marks it as copied', async () => {
        const page = await openPage();

        await page.find('button[aria-label="Copy the class bg-primary"]').trigger('click');
        await flushPromises();

        expect(navigator.clipboard.writeText).toHaveBeenCalledWith('bg-primary');
        expect(page.find('button[aria-label="Copy the class bg-primary"]').text()).toBe('Copied');
    });

    it('shows the font weights, the scale, the shapes and the rules', async () => {
        const page = await openPage();

        const typography = page.find('#typography').text();
        for (const name of Object.keys(designTokens.text)) expect(typography).toContain(name);
        const shapes = page.find('#shapes').text();
        for (const name of Object.keys(designTokens.radius)) expect(shapes).toContain(name);
        const rules = page.find('#usage').text();
        expect(rules).toContain('Screen background');
        expect(rules).toContain('Literal color: hex, rgb, rgba or hsl.');
    });

    it('simulates a loading button for a moment', async () => {
        vi.useFakeTimers();
        const page = await openPage();

        await buttonNamed(page, 'Simulate loading').trigger('click');
        expect(buttonNamed(page, 'Loading').attributes('disabled')).toBeDefined();

        await vi.advanceTimersByTimeAsync(1500);

        expect(buttonNamed(page, 'Simulate loading').attributes('disabled')).toBeUndefined();
    });

    it('turns the sample switch off and on', async () => {
        const page = await openPage();
        expect(page.find('label[for="ds-switch"]').text()).toBe('Notificações ligadas');

        await page.find('#ds-switch').trigger('click');

        expect(page.find('label[for="ds-switch"]').text()).toBe('Notificações desligadas');
    });

    it('measures the strength of the sample password', async () => {
        const page = await openPage();
        const before = page.find('#components').text();

        await page.find('#ds-password').setValue('Senha@Forte2026');

        expect(page.find('#components').text()).not.toBe(before);
    });

    it('explains an invalid sample photo and clears the message once a photo is chosen', async () => {
        const page = await openPage();
        const picker = page.findComponent({ name: 'AvatarPicker' });

        picker.vm.$emit('invalid', 'Envie uma imagem JPG, PNG ou WebP.');
        await flushPromises();
        expect(page.find('#ds-avatar-error').text()).toBe('Envie uma imagem JPG, PNG ou WebP.');

        picker.vm.$emit('update:modelValue', new File(['x'], 'eu.png', { type: 'image/png' }));
        await flushPromises();
        expect(page.find('#ds-avatar-error').exists()).toBe(false);
    });

    it('opens the sample dialog and closes it', async () => {
        const page = await openPage();

        await buttonNamed(page, 'Open dialog').trigger('click');
        await flushPromises();
        const dialog = document.querySelector('[role="dialog"]')!;
        expect(dialog.textContent).toContain('Dialog title');

        const close = [...dialog.querySelectorAll('button')].find(
            (button) => button.textContent?.trim() === 'Close'
        )!;
        close.click();
        await flushPromises();

        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it('opens the sample confirmation', async () => {
        const page = await openPage();

        await page
            .findAll('button')
            .find((button) => button.text() === 'Cancelar carona')!
            .trigger('click');
        await flushPromises();

        expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain(
            'Cancelar esta carona?'
        );
    });

    it('does not exist when the design system is turned off', async () => {
        useRuntimeConfig().public.designSystemEnabled = false;

        await mountSuspended(DesignSystemPage, { route: '/design-system' }).catch(() => undefined);

        expect(notFound).toHaveBeenCalledWith({
            statusCode: 404,
            statusMessage: 'Página não encontrada',
            fatal: true,
        });
    });

    it('keeps what is typed in the sample field', async () => {
        const page = await openPage();

        await page.find('#ds-normal').setValue('Olá');

        expect((page.find('#ds-normal').element as HTMLInputElement).value).toBe('Olá');
    });

    it('shows the sample tooltip', async () => {
        const page = await openPage();

        await page
            .findAll('button')
            .find((button) => button.text() === 'Hover me')!
            .trigger('focus');
        await flushPromises();

        expect(document.querySelector('[role="tooltip"]')?.textContent).toBe(
            'Short tip about the action'
        );
    });
});
