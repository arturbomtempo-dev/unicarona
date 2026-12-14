import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';

import type { RideHistoryEntry } from '@/lib/rides-api';
import RideHistoryReceiptDialog from '../RideHistoryReceiptDialog.vue';
import { asDriver, bruno, historyEntry, lucas } from './ride-history-entry';

type Dialog = Awaited<ReturnType<typeof mountSuspended<typeof RideHistoryReceiptDialog>>>;
const mounted: { unmount: () => void }[] = [];

async function openReceipt(ride: RideHistoryEntry | null): Promise<Dialog> {
    const dialog: Dialog = await mountSuspended(RideHistoryReceiptDialog, {
        props: {
            ride,
            viewerName: 'Rafael Teixeira',
            open: true,
            'onUpdate:open': (open: boolean) => dialog.setProps({ open }),
        },
        attachTo: document.body,
    });
    mounted.push(dialog);
    await flushPromises();
    return dialog;
}

const plain = (text: string | null | undefined) => (text ?? '').replace(/\u00a0/g, ' ').trim();
const content = () => document.querySelector('[role="dialog"]') as HTMLElement | null;

function rows() {
    return [...content()!.querySelectorAll('dl > div')].map((row) => [
        row.querySelector('dt')!.textContent!.trim(),
        plain(row.querySelector('dd')!.textContent),
    ]);
}

function total() {
    const line = content()!.querySelector('dl + div')!;
    return [...line.querySelectorAll('span')].map((span) => plain(span.textContent));
}

const ratingsSection = () =>
    content()!.querySelector('[aria-label="Avaliações da corrida"]') as HTMLElement;
const stars = (root: ParentNode) =>
    [...root.querySelectorAll('[role="img"]')].map((star) => star.getAttribute('aria-label'));

describe('RideHistoryReceiptDialog', () => {
    afterEach(() => {
        mounted.splice(0).forEach((dialog) => dialog.unmount());
    });

    it('shows the fare, the fee and the total paid by the passenger', async () => {
        await openReceipt(historyEntry());

        expect(content()!.textContent).toContain('Comprovante da carona');
        expect(content()!.textContent).toContain('Viagem em 15 de setembro de 2026.');
        expect(rows()).toEqual([
            ['Passageiro', 'Rafael Teixeira'],
            ['Motorista', 'Bruno Andrade'],
            ['Trajeto', 'Estação Gameleira → PUC Minas'],
            ['Saída', '07:20'],
            ['Tarifa fixa', 'R$ 5,01'],
            ['Taxa de serviço', 'R$ 0,99'],
        ]);
        expect(total()).toEqual(['Total pago', 'R$ 6,00']);
        expect(content()!.textContent).not.toContain('Soma dos pagamentos confirmados');
    });

    it('shows the passengers, the fare and the total received by the driver', async () => {
        await openReceipt(asDriver([bruno, lucas]));

        expect(rows()).toEqual([
            ['Motorista', 'Camila Ribeiro'],
            ['Passageiros', 'Bruno Andrade, Lucas Fernandes'],
            ['Trajeto', 'Estação Gameleira → PUC Minas'],
            ['Saída', '07:20'],
            ['Tarifa por passageiro', 'R$ 5,01'],
        ]);
        expect(total()).toEqual(['Total recebido', 'R$ 10,02']);
        expect(content()!.textContent).toContain(
            'Soma dos pagamentos confirmados, já sem a taxa do PIX.'
        );
    });

    it('uses the singular for one passenger', async () => {
        await openReceipt(asDriver([bruno]));

        expect(rows()[1]).toEqual(['Passageiro', 'Bruno Andrade']);
    });

    it('says when the driver had no passenger and nothing was received', async () => {
        await openReceipt(asDriver([], { earnedCents: null }));

        expect(rows()[1]).toEqual(['Passageiros', 'Nenhum']);
        expect(total()).toEqual(['Total recebido', 'R$ 0,00']);
    });

    it('says that nobody rated yet, without a rating button for the passenger', async () => {
        await openReceipt(historyEntry({ pendingRatingCount: 1 }));

        expect(ratingsSection().textContent).toContain('Sua avaliação');
        expect(ratingsSection().textContent).toContain('Você ainda não avaliou esta corrida.');
        expect(ratingsSection().textContent).toContain('Avaliação recebida');
        expect(ratingsSection().textContent).toContain('Ninguém avaliou você nesta corrida ainda.');
        expect(content()!.querySelector('a')).toBeNull();
    });

    it('shows the rating given by the passenger, without a name, and the one received', async () => {
        await openReceipt(
            historyEntry({
                myRatings: [
                    { rateeId: 'u1', score: 4, comment: 'Pontual.', createdAt: '2026-09-15' },
                ],
                receivedRatings: [{ score: 5, comment: null, createdAt: '2026-09-15' }],
            })
        );

        expect(stars(ratingsSection())).toEqual(['Nota 4 de 5', 'Nota 5 de 5']);
        expect(ratingsSection().textContent).toContain('Pontual.');
        expect(ratingsSection().textContent).not.toContain('Bruno Andrade');
        const filled = ratingsSection().querySelectorAll('[role="img"]')[0]!;
        expect(filled.querySelectorAll('.fill-primary')).toHaveLength(4);
        expect(content()!.querySelector('a')).toBeNull();
    });

    it('names each passenger rated by the driver and lists every rating received', async () => {
        await openReceipt(
            asDriver([bruno, lucas], {
                myRatings: [
                    { rateeId: 'u1', score: 5, comment: null, createdAt: '2026-09-15T10:00' },
                    { rateeId: 'u3', score: 3, comment: 'Atrasou.', createdAt: '2026-09-15T10:01' },
                ],
                receivedRatings: [
                    { score: 5, comment: 'Ótima motorista.', createdAt: '2026-09-15T11:00' },
                    { score: 4, comment: null, createdAt: '2026-09-15T11:01' },
                ],
            })
        );

        const text = ratingsSection().textContent!;
        expect(text).toContain('Suas avaliações');
        expect(text).toContain('Bruno Andrade');
        expect(text).toContain('Lucas Fernandes');
        expect(text).toContain('Atrasou.');
        expect(text).toContain('Avaliações recebidas');
        expect(text).toContain('Ótima motorista.');
        expect(stars(ratingsSection())).toEqual([
            'Nota 5 de 5',
            'Nota 3 de 5',
            'Nota 5 de 5',
            'Nota 4 de 5',
        ]);
    });

    it('offers to rate the passengers still missing', async () => {
        await openReceipt(asDriver([bruno, lucas], { pendingRatingCount: 2 }));

        expect(content()!.querySelector('a')?.textContent?.trim()).toBe('Avaliar passageiros');
    });

    it('shows an empty receipt while no ride is selected', async () => {
        await openReceipt(null);

        expect(content()!.querySelector('dl')).toBeNull();
        expect(content()!.querySelector('[aria-label="Avaliações da corrida"]')).toBeNull();
        expect(content()!.textContent).not.toContain('Viagem em');
    });

    it('closes with the close button', async () => {
        const dialog = await openReceipt(historyEntry());

        const close = [...content()!.querySelectorAll('button')].find(
            (button) => button.textContent?.trim() === 'Fechar'
        )!;
        close.click();
        await flushPromises();

        expect(dialog.emitted('update:open')).toEqual([[false]]);
        expect(content()).toBeNull();
    });
});
