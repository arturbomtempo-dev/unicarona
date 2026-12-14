import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardAction, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogFooter, DialogScrollContent, DialogTitle } from '@/components/ui/dialog';
import { PasswordInput } from '@/components/ui/password-input';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectItemText,
    SelectLabel,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

const mounted: { unmount: () => void }[] = [];

async function mount(component: ReturnType<typeof defineComponent>) {
    const wrapper = await mountSuspended(component, { attachTo: document.body });
    mounted.push(wrapper);
    await flushPromises();
    return wrapper;
}

describe('ui primitives', () => {
    afterEach(() => {
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    });

    it('shows and hides the password', async () => {
        const wrapper = await mount(
            defineComponent({
                setup: () => () => h(PasswordInput, { id: 'senha', modelValue: 'Carona@2026' }),
            })
        );
        const input = () => wrapper.find('#senha');
        const toggle = () => wrapper.find('button');

        expect(input().attributes('type')).toBe('password');
        expect(toggle().attributes('aria-label')).toBe('Mostrar senha');
        expect(toggle().attributes('aria-pressed')).toBe('false');

        await toggle().trigger('click');

        expect(input().attributes('type')).toBe('text');
        expect(toggle().attributes('aria-label')).toBe('Ocultar senha');
        expect(toggle().attributes('aria-pressed')).toBe('true');

        await toggle().trigger('click');
        expect(input().attributes('type')).toBe('password');
    });

    it('places an action in the card header and a footer below the content', async () => {
        const wrapper = await mount(
            defineComponent({
                setup: () => () =>
                    h(Card, null, () => [
                        h(CardHeader, null, () => [
                            h(CardTitle, null, () => 'Carteira'),
                            h(CardAction, { class: 'extra' }, () => 'Ver'),
                        ]),
                        h(CardFooter, null, () => 'Rodapé'),
                    ]),
            })
        );

        expect(wrapper.find('[data-slot="card-action"]').text()).toBe('Ver');
        expect(wrapper.find('[data-slot="card-action"]').classes()).toContain('extra');
        expect(wrapper.find('[data-slot="card-footer"]').text()).toBe('Rodapé');
    });

    it('groups the options of a select under a label and a separator', async () => {
        await mount(
            defineComponent({
                setup: () => () =>
                    h(Select, { open: true, modelValue: 'ufmg' }, () => [
                        h(SelectTrigger, { 'aria-label': 'Universidade' }, () => h(SelectValue)),
                        h(SelectContent, null, () => [
                            h(SelectGroup, null, () => [
                                h(SelectLabel, null, () => 'Públicas'),
                                h(SelectItem, { value: 'ufmg' }, () => 'UFMG'),
                            ]),
                            h(SelectSeparator),
                            h(SelectItem, { value: 'puc' }, () =>
                                h(SelectItemText, null, () => 'PUC Minas')
                            ),
                        ]),
                    ]),
            })
        );

        expect(document.querySelector('[data-slot="select-label"]')?.textContent).toBe('Públicas');
        expect(document.querySelector('[data-slot="select-separator"]')).not.toBeNull();
        expect(document.querySelector('[data-slot="select-group"]')?.textContent).toContain('UFMG');
        expect(document.querySelector('[data-slot="select-item-text"]')?.textContent).toBe(
            'PUC Minas'
        );
    });

    it('shows the initials while the photo of the avatar does not load', async () => {
        const wrapper = await mount(
            defineComponent({
                setup: () => () =>
                    h(Avatar, null, () => [
                        h(AvatarImage, { src: 'https://cdn.example/eu.jpg', alt: '' }),
                        h(AvatarFallback, null, () => 'BA'),
                    ]),
            })
        );

        expect(wrapper.text()).toBe('BA');
    });

    it('offers a close button in the dialog footer when asked', async () => {
        const open = ref(true);
        await mount(
            defineComponent({
                setup: () => () =>
                    h(
                        Dialog,
                        {
                            open: open.value,
                            'onUpdate:open': (value: boolean) => (open.value = value),
                        },
                        () =>
                            h(DialogScrollContent, null, () => [
                                h(DialogTitle, null, () => 'Comprovante'),
                                h(DialogFooter, { showCloseButton: true }),
                            ])
                    ),
            })
        );

        const close = [...document.querySelectorAll('[data-slot="dialog-footer"] button')];
        expect(close.map((button) => button.textContent?.trim())).toEqual(['Fechar']);

        (close[0] as HTMLButtonElement).click();
        await flushPromises();

        expect(open.value).toBe(false);
    });

    it('keeps the long dialog open when the scroll bar of the page is clicked', async () => {
        const open = ref(true);
        await mount(
            defineComponent({
                setup: () => () =>
                    h(
                        Dialog,
                        {
                            open: open.value,
                            'onUpdate:open': (value: boolean) => (open.value = value),
                        },
                        () =>
                            h(DialogScrollContent, null, () => h(DialogTitle, null, () => 'Longo'))
                    ),
            })
        );
        const overlay = document.querySelector('[role="dialog"]')!.parentElement!;

        const onScrollBar = new PointerEvent('pointerdown', { bubbles: true });
        Object.defineProperty(onScrollBar, 'offsetX', { value: overlay.clientWidth + 5 });
        Object.defineProperty(onScrollBar, 'offsetY', { value: 10 });
        overlay.dispatchEvent(onScrollBar);
        await flushPromises();
        expect(open.value).toBe(true);

        const outside = new PointerEvent('pointerdown', { bubbles: true });
        Object.defineProperty(outside, 'offsetX', { value: 0 });
        Object.defineProperty(outside, 'offsetY', { value: 0 });
        overlay.dispatchEvent(outside);
        await flushPromises();

        expect(open.value).toBe(false);
    });
});
