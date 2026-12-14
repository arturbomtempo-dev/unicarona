import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';

import DatePicker from '../DatePicker.vue';

type Picker = Awaited<ReturnType<typeof mountSuspended<typeof DatePicker>>>;
const mounted: { unmount: () => void }[] = [];

async function openPicker(props: Record<string, unknown> = {}): Promise<Picker> {
    const picker: Picker = await mountSuspended(DatePicker, {
        props: {
            id: 'ride-date',
            min: '2030-10-10',
            modelValue: '',
            'onUpdate:modelValue': (value: string) => picker.setProps({ modelValue: value }),
            ...props,
        },
        attachTo: document.body,
    });
    mounted.push(picker);
    return picker;
}

const input = (picker: Picker) => picker.find('input');
const typed = (picker: Picker) => (input(picker).element as HTMLInputElement).value;
const lastValue = (picker: Picker) => picker.props('modelValue');
const calendar = () => document.querySelector('[role="dialog"]');
const day = (iso: string) => document.querySelector(`[data-value="${iso}"]`) as HTMLElement | null;

async function openCalendar(picker: Picker) {
    await picker.find('button[aria-label="Abrir calendário"]').trigger('click');
    await flushPromises();
}

describe('DatePicker', () => {
    afterEach(() => {
        mounted.splice(0).forEach((picker) => picker.unmount());
    });

    it('shows the chosen date as dd/mm/aaaa', async () => {
        const picker = await openPicker({ modelValue: '2030-10-11' });

        expect(typed(picker)).toBe('11/10/2030');
        expect(input(picker).attributes('placeholder')).toBe('dd/mm/aaaa');
        expect(input(picker).attributes('inputmode')).toBe('numeric');
    });

    it('masks the digits while the person types and only sets the date once it is complete', async () => {
        const picker = await openPicker();

        await input(picker).setValue('11a10');
        expect(typed(picker)).toBe('11/10');
        expect(lastValue(picker)).toBe('');

        await input(picker).setValue('11/10/2030999');

        expect(typed(picker)).toBe('11/10/2030');
        expect(lastValue(picker)).toBe('2030-10-11');
    });

    it('keeps the typed text but no date for a day that does not exist', async () => {
        const picker = await openPicker();

        await input(picker).setValue('31022030');

        expect(typed(picker)).toBe('31/02/2030');
        expect(lastValue(picker)).toBe('');
    });

    it('refuses a date before the minimum', async () => {
        const picker = await openPicker();

        await input(picker).setValue('09102030');

        expect(lastValue(picker)).toBe('');
    });

    it('accepts the minimum date itself', async () => {
        const picker = await openPicker();

        await input(picker).setValue('10102030');

        expect(lastValue(picker)).toBe('2030-10-10');
    });

    it('uses today as the minimum when none is given', async () => {
        const picker = await openPicker({ min: undefined });

        await input(picker).setValue('01012000');
        expect(lastValue(picker)).toBe('');

        await input(picker).setValue('01012100');
        expect(lastValue(picker)).toBe('2100-01-01');
    });

    it('follows a date set from outside and clears the text when it is removed', async () => {
        const picker = await openPicker();

        await picker.setProps({ modelValue: '2030-12-25' });
        expect(typed(picker)).toBe('25/12/2030');

        await picker.setProps({ modelValue: '' });
        expect(typed(picker)).toBe('');
    });

    it('opens a calendar in Portuguese on the chosen month and picks a day', async () => {
        const picker = await openPicker({ modelValue: '2030-10-11' });

        await openCalendar(picker);

        expect(calendar()?.textContent).toContain('outubro de 2030');
        expect(day('2030-10-11')?.hasAttribute('data-selected')).toBe(true);
        expect(day('2030-10-09')?.hasAttribute('data-disabled')).toBe(true);

        day('2030-10-20')!.click();
        await flushPromises();

        expect(lastValue(picker)).toBe('2030-10-20');
        expect(typed(picker)).toBe('20/10/2030');
        expect(calendar()).toBeNull();
    });

    it('moves between the months', async () => {
        const picker = await openPicker({ modelValue: '2030-10-11' });
        await openCalendar(picker);

        (document.querySelector('[aria-label="Próximo mês"]') as HTMLElement).click();
        await flushPromises();

        expect(calendar()?.textContent).toContain('novembro de 2030');
    });

    it('passes the error state and the description to the field and reports the blur', async () => {
        const picker = await openPicker({ invalid: true, describedBy: 'ride-date-error' });

        await input(picker).trigger('blur');

        expect(input(picker).attributes('aria-invalid')).toBe('true');
        expect(input(picker).attributes('aria-describedby')).toBe('ride-date-error');
        expect(picker.emitted('blur')).toHaveLength(1);
    });

    it('keeps the date when the chosen day is clicked again', async () => {
        const picker = await openPicker({ modelValue: '2030-10-11' });
        await openCalendar(picker);

        day('2030-10-11')!.click();
        await flushPromises();

        expect(lastValue(picker)).toBe('2030-10-11');
        expect(typed(picker)).toBe('11/10/2030');
    });
});
