import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AvatarPicker from '../AvatarPicker.vue';

type Picker = Awaited<ReturnType<typeof mountSuspended<typeof AvatarPicker>>>;
const mounted: { unmount: () => void }[] = [];

const photo = new File(['photo'], 'eu.jpg', { type: 'image/jpeg' });

async function openPicker(props: Record<string, unknown> = {}): Promise<Picker> {
    const picker: Picker = await mountSuspended(AvatarPicker, {
        props: {
            id: 'avatar',
            modelValue: null,
            'onUpdate:modelValue': (file: File | null) => picker.setProps({ modelValue: file }),
            ...props,
        },
    });
    mounted.push(picker);
    return picker;
}

const fileInput = (picker: Picker) => picker.find('input[type="file"]');
const chooseButton = (picker: Picker) => picker.find('#avatar');
const removeButton = (picker: Picker) =>
    picker.findAll('button').find((button) => button.text() === 'Remover foto');

async function pick(picker: Picker, files: File[]) {
    const input = fileInput(picker).element as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: files, configurable: true });
    await fileInput(picker).trigger('change');
}

describe('AvatarPicker', () => {
    beforeEach(() => {
        vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:avatar-preview');
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    });

    afterEach(() => {
        mounted.splice(0).forEach((picker) => picker.unmount());
        vi.restoreAllMocks();
    });

    it('invites to choose a photo and accepts only images', async () => {
        const picker = await openPicker();

        expect(chooseButton(picker).attributes('aria-label')).toBe('Escolher foto de perfil');
        expect(fileInput(picker).attributes('accept')).toBe('image/jpeg,image/png,image/webp');
        expect(picker.find('img').exists()).toBe(false);
        expect(removeButton(picker)).toBeUndefined();
    });

    it('opens the file chooser from the photo button', async () => {
        const picker = await openPicker();
        const click = vi.spyOn(fileInput(picker).element as HTMLInputElement, 'click');

        await chooseButton(picker).trigger('click');

        expect(click).toHaveBeenCalledTimes(1);
    });

    it('previews the chosen photo and lets it be removed', async () => {
        const picker = await openPicker();

        await pick(picker, [photo]);

        expect(picker.emitted('update:modelValue')).toEqual([[photo]]);
        expect(picker.find('img').attributes('src')).toBe('blob:avatar-preview');
        expect(chooseButton(picker).attributes('aria-label')).toBe('Trocar foto de perfil');

        await removeButton(picker)!.trigger('click');

        expect(picker.emitted('update:modelValue')!.at(-1)).toEqual([null]);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:avatar-preview');
        expect(picker.find('img').exists()).toBe(false);
    });

    it('refuses a file that is not an image', async () => {
        const picker = await openPicker();

        await pick(picker, [new File(['%PDF'], 'documento.pdf', { type: 'application/pdf' })]);

        expect(picker.emitted('invalid')).toEqual([['Envie uma imagem JPG, PNG ou WebP.']]);
        expect(picker.emitted('update:modelValue')).toBeUndefined();
    });

    it('refuses a photo larger than 5 MB', async () => {
        const picker = await openPicker();
        const large = new File(['x'], 'grande.png', { type: 'image/png' });
        Object.defineProperty(large, 'size', { value: 5 * 1024 * 1024 + 1 });

        await pick(picker, [large]);

        expect(picker.emitted('invalid')).toEqual([['A foto de perfil deve ter no máximo 5 MB.']]);
        expect(picker.emitted('update:modelValue')).toBeUndefined();
    });

    it('does nothing when the chooser is closed without a file', async () => {
        const picker = await openPicker();

        await pick(picker, []);

        expect(picker.emitted('invalid')).toBeUndefined();
        expect(picker.emitted('update:modelValue')).toBeUndefined();
    });

    it('shows the current photo and asks to remove it', async () => {
        const picker = await openPicker({ currentUrl: 'https://cdn.example/eu.jpg' });

        expect(picker.find('img').attributes('src')).toBe('https://cdn.example/eu.jpg');

        await removeButton(picker)!.trigger('click');

        expect(picker.emitted('removeCurrent')).toHaveLength(1);
    });

    it('shows the error and links it to the photo button', async () => {
        const picker = await openPicker({ error: 'Envie uma imagem JPG, PNG ou WebP.' });

        expect(picker.find('#avatar-error').text()).toBe('Envie uma imagem JPG, PNG ou WebP.');
        expect(chooseButton(picker).attributes('aria-describedby')).toBe('avatar-error');
    });

    it('frees the preview when it leaves the page', async () => {
        const picker = await openPicker({ modelValue: photo });

        mounted.splice(mounted.indexOf(picker), 1);
        picker.unmount();

        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:avatar-preview');
    });
});
