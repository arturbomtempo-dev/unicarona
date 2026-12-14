import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'vue-sonner';

import { ApiError } from '@/lib/api-client';
import {
    createRating,
    fetchPendingRatings,
    type PendingRating,
    type Rating,
    type RatingTarget,
} from '@/lib/ratings-api';
import PendingRatings from '../PendingRatings.vue';

vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/lib/ratings-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/ratings-api')>()),
    fetchPendingRatings: vi.fn(),
    createRating: vi.fn(),
}));

function target(id: string, name: string, role: RatingTarget['role']): RatingTarget {
    return {
        user: { id, name, university: 'PUC Minas', avatarUrl: null },
        role,
        rating: null,
    };
}

const bruno = target('u1', 'Bruno Andrade', 'passenger');
const lucas = target('u3', 'Lucas Fernandes', 'passenger');
const camila = target('u2', 'Camila Ribeiro', 'driver');

const drivenRide: PendingRating = {
    rideId: 'r1',
    origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
    destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
    departureAt: new Date(2026, 8, 15, 7, 20).toISOString(),
    completedAt: new Date(2026, 8, 15, 7, 55).toISOString(),
    targets: [bruno, lucas],
};

const ridden: PendingRating = {
    ...drivenRide,
    rideId: 'r2',
    destination: { label: 'Savassi', latitude: -19.9381, longitude: -43.9347 },
    targets: [camila],
};

function rating(rateeId: string, rideId = 'r1'): Rating {
    return {
        id: `rt-${rateeId}`,
        rideId,
        rateeId,
        score: 5,
        comment: null,
        createdAt: '2026-09-15T11:00:00.000Z',
    };
}

type Page = Awaited<ReturnType<typeof mountSuspended<typeof PendingRatings>>>;
const mounted: { unmount: () => void }[] = [];

async function openPage(props: InstanceType<typeof PendingRatings>['$props'] = {}): Promise<Page> {
    const page = await mountSuspended(PendingRatings, { props, attachTo: document.body });
    mounted.push(page);
    await flushPromises();
    return page;
}

const pending = (page: Page) => page.find('[aria-labelledby="avaliacoes-pendentes"]');
const forms = (page: Page) => page.findAll('form');
const formOf = (page: Page, name: string) =>
    forms(page).find((form) => form.text().includes(name))!;
const plain = (text: string) => text.replace(/\u00a0/g, ' ');

async function star(form: ReturnType<typeof formOf>, score: number) {
    await form.findAll('[role="radio"]')[score - 1]!.trigger('click');
}

async function send(form: ReturnType<typeof formOf>) {
    await form.trigger('submit');
    await flushPromises();
}

describe('PendingRatings', () => {
    beforeEach(() => {
        vi.mocked(fetchPendingRatings).mockReset().mockResolvedValue([drivenRide, ridden]);
        vi.mocked(createRating).mockReset();
        vi.mocked(toast.success).mockClear();
        vi.mocked(toast.error).mockClear();
    });

    afterEach(() => {
        mounted.splice(0).forEach((page) => page.unmount());
    });

    it('lists each ride waiting for a rating with a form for each person', async () => {
        const page = await openPage();

        const titles = pending(page)
            .findAll('h3')
            .map((title) => plain(title.text()));
        expect(titles).toEqual([
            'Estação Gameleira até PUC Minas',
            'Estação Gameleira até Savassi',
        ]);
        expect(pending(page).text()).toContain('15 set, 07:20');
        expect(forms(page)).toHaveLength(3);
        expect(formOf(page, 'Bruno Andrade').text()).toContain('Avalie o passageiro');
        expect(formOf(page, 'Camila Ribeiro').text()).toContain('Avalie o motorista');
        expect(formOf(page, 'Bruno Andrade').text()).toContain('Clique nas estrelas para avaliar');
    });

    it('describes the chosen score', async () => {
        const page = await openPage();
        const form = formOf(page, 'Bruno Andrade');

        await star(form, 4);

        expect(form.find('[aria-live="polite"]').text()).toBe('Bom');
        expect(form.findAll('[role="radio"]')[3]!.attributes('aria-checked')).toBe('true');
        expect(form.findAll('[role="radio"]')[3]!.findAll('.fill-primary')).toHaveLength(1);
        expect(form.findAll('[role="radio"]')[4]!.find('.fill-primary').exists()).toBe(false);
        expect(form.find('[role="radiogroup"]').attributes('aria-label')).toBe(
            'Nota para Bruno Andrade'
        );
        expect(form.findAll('[role="radio"]')[0]!.attributes('aria-label')).toBe('1 estrela');
    });

    it('keeps the send button disabled until a score is chosen', async () => {
        const page = await openPage();
        const form = formOf(page, 'Bruno Andrade');
        const button = () => form.find('button[type="submit"]');

        expect(button().attributes('disabled')).toBeDefined();
        await star(form, 4);
        expect(button().attributes('disabled')).toBeUndefined();
    });

    it('asks for a score before sending', async () => {
        const page = await openPage();
        const form = formOf(page, 'Bruno Andrade');

        await send(form);

        expect(form.find('[role="alert"]').text()).toBe('Escolha uma nota de 1 a 5.');
        expect(createRating).not.toHaveBeenCalled();
    });

    it('sends the rating, thanks the person and removes only that person from the list', async () => {
        vi.mocked(createRating).mockResolvedValue(rating('u1'));
        const page = await openPage();
        const form = formOf(page, 'Bruno Andrade');
        await star(form, 5);
        await form.find('input').setValue('Pontual e educado.');

        await send(form);

        expect(createRating).toHaveBeenCalledWith(expect.anything(), 'r1', {
            rateeId: 'u1',
            score: 5,
            comment: 'Pontual e educado.',
        });
        expect(toast.success).toHaveBeenCalledWith('Avaliação enviada. Obrigado!');
        expect(forms(page)).toHaveLength(2);
        expect(pending(page).text()).not.toContain('Bruno Andrade');
        expect(pending(page).text()).toContain('Lucas Fernandes');
    });

    it('removes the ride once everybody in it was rated', async () => {
        vi.mocked(createRating).mockResolvedValue(rating('u2', 'r2'));
        const page = await openPage();
        const form = formOf(page, 'Camila Ribeiro');
        await star(form, 3);

        await send(form);

        expect(pending(page).findAll('h3')).toHaveLength(1);
    });

    it('shows that it is sending and does not send twice', async () => {
        let finish: (value: Rating) => void = () => undefined;
        vi.mocked(createRating).mockReturnValue(new Promise((resolve) => (finish = resolve)));
        const page = await openPage();
        const form = formOf(page, 'Bruno Andrade');
        await star(form, 5);

        await send(form);
        const button = form.find('button[type="submit"]');
        expect(button.text()).toBe('Enviando...');
        expect(button.attributes('aria-busy')).toBe('true');
        expect(form.find('input').attributes('disabled')).toBeDefined();
        await send(form);

        expect(createRating).toHaveBeenCalledTimes(1);
        finish(rating('u1'));
        await flushPromises();
    });

    it('explains why the rating was not sent and keeps the form', async () => {
        vi.mocked(createRating).mockRejectedValue(new ApiError('network', 'offline'));
        const page = await openPage();
        const form = formOf(page, 'Bruno Andrade');
        await star(form, 2);

        await send(form);

        expect(toast.error).toHaveBeenCalledWith('Não foi possível enviar a avaliação.', {
            description:
                'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.',
        });
        expect(forms(page)).toHaveLength(3);
        expect(form.find('button[type="submit"]').text()).toBe('Enviar avaliação');
    });

    it('says when there is nothing to rate', async () => {
        vi.mocked(fetchPendingRatings).mockResolvedValue([]);
        const page = await openPage();

        expect(pending(page).text()).toContain('Nenhuma avaliação pendente');
        expect(forms(page)).toHaveLength(0);
    });

    it('shows that the pending ratings are loading', async () => {
        vi.mocked(fetchPendingRatings).mockReturnValue(new Promise(() => undefined));
        const page = await openPage();

        expect(pending(page).find('[role="status"]').text()).toBe('Carregando suas avaliações...');
    });

    it('explains the failure and loads again on request', async () => {
        vi.mocked(fetchPendingRatings).mockRejectedValueOnce(new ApiError('network', 'offline'));
        const page = await openPage();

        const alert = pending(page).find('[role="alert"]');
        expect(alert.text()).toContain(
            'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.'
        );

        await alert.find('button').trigger('click');
        await flushPromises();

        expect(fetchPendingRatings).toHaveBeenCalledTimes(2);
        expect(forms(page)).toHaveLength(3);
    });

    it('keeps only the passengers to rate on the driver page', async () => {
        const page = await openPage({ targetRole: 'passenger' });

        expect(forms(page)).toHaveLength(2);
        expect(pending(page).text()).not.toContain('Camila Ribeiro');
    });

    it('keeps only the driver to rate on the trips page', async () => {
        const page = await openPage({ targetRole: 'driver' });

        expect(forms(page)).toHaveLength(1);
        expect(formOf(page, 'Camila Ribeiro').text()).toContain('Avalie o motorista');
    });
});
