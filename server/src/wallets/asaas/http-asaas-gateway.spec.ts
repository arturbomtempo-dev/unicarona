import type { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.schema.js';
import { AsaasNotConfiguredError, AsaasRequestError } from './asaas-gateway.js';
import { CHARGE_REQUEST_TIMEOUT_MS, HttpAsaasGateway } from './http-asaas-gateway.js';

const BASE_URL = 'https://api-sandbox.asaas.com/v3';

function gatewayWith(apiKey: string | undefined) {
    const values: Partial<Record<keyof Env, unknown>> = {
        ASAAS_API_KEY: apiKey,
        ASAAS_API_URL: BASE_URL,
    };
    const config = { get: (key: keyof Env) => values[key] } as unknown as ConfigService<Env, true>;
    return new HttpAsaasGateway(config);
}

function jsonResponse(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function sentRequest(fetchMock: { mock: { calls: unknown[][] } }, index = 0) {
    const [url, rawInit] = fetchMock.mock.calls[index];
    const init = rawInit as RequestInit;
    const headers = init.headers as Record<string, string>;
    return {
        url,
        method: init.method,
        headers,
        body: init.body === undefined ? undefined : JSON.parse(init.body as string),
    };
}

const pixPaymentInput = {
    customerId: 'cus_1',
    valueCents: 600,
    dueDate: '2026-11-21',
    description: 'Carona UniCarona',
    externalReference: 'request_1',
    split: { walletId: 'wallet_driver', fixedValueCents: 501 },
};

const accountInput = {
    name: 'Bruno Andrade',
    email: 'bruno@pucminas.edu.br',
    cpfCnpj: '52998224725',
    birthDate: '2000-05-10',
    mobilePhone: '31999999999',
    incomeValue: 1000,
    postalCode: '30535901',
    address: 'Avenida Dom José Gaspar',
    addressNumber: '500',
    province: 'Coração Eucarístico',
};

describe('HttpAsaasGateway', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('creates a subaccount with the parent key and returns its identifiers', async () => {
        const fetchMock = vi
            .spyOn(globalThis, 'fetch')
            .mockResolvedValue(
                jsonResponse({ id: 'acc_1', walletId: 'wallet_1', apiKey: 'must_not_leak' })
            );

        const account = await gatewayWith('parent_key').createAccount(accountInput);

        const [url, rawInit] = fetchMock.mock.calls[0];
        const init = rawInit as RequestInit;
        expect(url).toBe(`${BASE_URL}/accounts`);
        expect(init.method).toBe('POST');
        expect((init.headers as Record<string, string>).access_token).toBe('parent_key');
        expect(JSON.parse(init.body as string)).toEqual(accountInput);
        expect(account).toEqual({ id: 'acc_1', walletId: 'wallet_1' });
    });

    it('refuses to call Asaas without the parent key', async () => {
        const fetchMock = vi.spyOn(globalThis, 'fetch');

        await expect(gatewayWith(undefined).createAccount(accountInput)).rejects.toBeInstanceOf(
            AsaasNotConfiguredError
        );
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('turns an Asaas error body into a request error with the descriptions', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            jsonResponse({ errors: [{ code: 'invalid_object', description: 'CEP inválido' }] }, 400)
        );

        const failure = await gatewayWith('parent_key')
            .createAccount(accountInput)
            .catch((error: unknown) => error);

        expect(failure).toBeInstanceOf(AsaasRequestError);
        expect((failure as AsaasRequestError).status).toBe(400);
        expect((failure as AsaasRequestError).descriptions).toEqual(['CEP inválido']);
    });

    it('keeps the status when the error body is not JSON', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            new Response('bad gateway', { status: 502 })
        );

        const failure = await gatewayWith('parent_key')
            .createAccount(accountInput)
            .catch((error: unknown) => error);

        expect((failure as AsaasRequestError).status).toBe(502);
        expect((failure as AsaasRequestError).descriptions).toEqual([]);
    });

    it('reads the account number of a subaccount with the parent key', async () => {
        const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            jsonResponse({
                id: 'acc_1',
                accountNumber: { agency: '0001', account: '359249', accountDigit: '3' },
            })
        );

        await expect(gatewayWith('parent_key').getAccountNumber('acc_1')).resolves.toEqual({
            agency: '0001',
            account: '359249',
            digit: '3',
        });
        const [url, rawInit] = fetchMock.mock.calls[0];
        expect(url).toBe(`${BASE_URL}/accounts/acc_1`);
        expect((rawInit as RequestInit).method).toBe('GET');
        expect((rawInit as RequestInit).body).toBeUndefined();
    });

    it('returns null when the subaccount has no account number yet', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            jsonResponse({ id: 'acc_1', accountNumber: null })
        );

        await expect(gatewayWith('parent_key').getAccountNumber('acc_1')).resolves.toBeNull();
    });

    it('shows a missing agency or check digit as empty text', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            jsonResponse({ id: 'acc_1', accountNumber: { account: '359249' } })
        );

        await expect(gatewayWith('parent_key').getAccountNumber('acc_1')).resolves.toEqual({
            agency: '',
            account: '359249',
            digit: '',
        });
    });

    it('collects the splits sent to one wallet across pages and ignores the others', async () => {
        const fetchMock = vi
            .spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(
                jsonResponse({
                    hasMore: true,
                    data: [
                        { walletId: 'mine', status: 'DONE', totalValue: 3.5 },
                        { walletId: 'other', status: 'DONE', totalValue: 9 },
                    ],
                })
            )
            .mockResolvedValueOnce(
                jsonResponse({
                    hasMore: false,
                    data: [{ walletId: 'mine', status: 'AWAITING_CREDIT', totalValue: 2 }],
                })
            );

        await expect(gatewayWith('parent_key').listSplitsPaidTo('mine')).resolves.toEqual([
            { status: 'DONE', totalValue: 3.5 },
            { status: 'AWAITING_CREDIT', totalValue: 2 },
        ]);
        expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
            `${BASE_URL}/payments/splits/paid?limit=100&offset=0`,
            `${BASE_URL}/payments/splits/paid?limit=100&offset=100`,
        ]);
    });

    it('stops after the page limit even if Asaas keeps saying there is more', async () => {
        const fetchMock = vi
            .spyOn(globalThis, 'fetch')
            .mockImplementation(async () => jsonResponse({ hasMore: true, data: [] }));

        await gatewayWith('parent_key').listSplitsPaidTo('mine');

        expect(fetchMock).toHaveBeenCalledTimes(20);
    });

    describe('PIX charge', () => {
        it('creates the passenger as a customer and returns the customer id', async () => {
            const fetchMock = vi
                .spyOn(globalThis, 'fetch')
                .mockResolvedValue(jsonResponse({ id: 'cus_1', object: 'customer' }));
            const customer = {
                name: 'Lucas Fernandes',
                email: 'lucas@pucminas.edu.br',
                cpfCnpj: '52998224725',
            };

            await expect(gatewayWith('parent_key').createCustomer(customer)).resolves.toBe('cus_1');
            expect(sentRequest(fetchMock)).toEqual({
                url: `${BASE_URL}/customers`,
                method: 'POST',
                headers: {
                    access_token: 'parent_key',
                    'User-Agent': 'UniCarona/1.0.0',
                    'Content-Type': 'application/json',
                },
                body: customer,
            });
        });

        it('creates a PIX charge in reais with the fixed driver share as the split', async () => {
            const fetchMock = vi
                .spyOn(globalThis, 'fetch')
                .mockResolvedValue(jsonResponse({ id: 'pay_1', status: 'PENDING' }));

            await expect(gatewayWith('parent_key').createPixPayment(pixPaymentInput)).resolves.toBe(
                'pay_1'
            );
            const request = sentRequest(fetchMock);
            expect(request.url).toBe(`${BASE_URL}/payments`);
            expect(request.method).toBe('POST');
            expect(request.body).toEqual({
                customer: 'cus_1',
                billingType: 'PIX',
                value: 6,
                dueDate: '2026-11-21',
                description: 'Carona UniCarona',
                externalReference: 'request_1',
                split: [{ walletId: 'wallet_driver', fixedValue: 5.01 }],
            });
        });

        it('reads only the copy-and-paste code and the image of the QR code', async () => {
            const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
                jsonResponse({
                    payload: '00020126580014br.gov.bcb.pix',
                    encodedImage: 'iVBORw0KGgo=',
                    expirationDate: '2026-11-21 23:59:59',
                })
            );

            await expect(gatewayWith('parent_key').getPixQrCode('pay_1')).resolves.toEqual({
                payload: '00020126580014br.gov.bcb.pix',
                encodedImage: 'iVBORw0KGgo=',
            });
            const request = sentRequest(fetchMock);
            expect(request.url).toBe(`${BASE_URL}/payments/pay_1/pixQrCode`);
            expect(request.method).toBe('GET');
            expect(request.body).toBeUndefined();
            expect(request.headers['Content-Type']).toBeUndefined();
        });

        it('waits at most 3 seconds for each step of the charge and 20 for the other calls', async () => {
            vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
                jsonResponse({ id: 'any', payload: '', encodedImage: '', status: 'PENDING' })
            );
            const timeout = vi.spyOn(AbortSignal, 'timeout');
            const gateway = gatewayWith('parent_key');

            await gateway.createCustomer({ name: 'Lucas', email: 'l@ufmg.edu.br', cpfCnpj: '1' });
            await gateway.createPixPayment(pixPaymentInput);
            await gateway.getPixQrCode('pay_1');
            await gateway.getPaymentStatus('pay_1');

            expect(timeout.mock.calls.map(([ms]) => ms)).toEqual([
                CHARGE_REQUEST_TIMEOUT_MS,
                CHARGE_REQUEST_TIMEOUT_MS,
                CHARGE_REQUEST_TIMEOUT_MS,
                20_000,
            ]);
        });

        it.each(['CONFIRMED', 'RECEIVED', 'REFUNDED'])(
            'reads the %s status of a charge',
            async (status) => {
                const fetchMock = vi
                    .spyOn(globalThis, 'fetch')
                    .mockResolvedValue(jsonResponse({ id: 'pay_1', status }));

                await expect(gatewayWith('parent_key').getPaymentStatus('pay_1')).resolves.toBe(
                    status
                );
                const request = sentRequest(fetchMock);
                expect(request.url).toBe(`${BASE_URL}/payments/pay_1`);
                expect(request.method).toBe('GET');
            }
        );

        it.each([
            ['getPixQrCode', '/pixQrCode'],
            ['getPaymentStatus', ''],
            ['cancelPayment', ''],
            ['refundPayment', '/refund'],
            ['listRefundStatuses', '/refunds'],
        ] as const)(
            '%s escapes the charge id before putting it in the path',
            async (method, suffix) => {
                const fetchMock = vi
                    .spyOn(globalThis, 'fetch')
                    .mockImplementation(async () =>
                        jsonResponse({ status: 'PENDING', payload: '', encodedImage: '', data: [] })
                    );

                await gatewayWith('parent_key')[method]('pay/1?status=x');

                expect(sentRequest(fetchMock).url).toBe(
                    `${BASE_URL}/payments/pay%2F1%3Fstatus%3Dx${suffix}`
                );
            }
        );
    });

    describe('cancellation and refund', () => {
        it('cancels an unpaid charge with DELETE and no body', async () => {
            const fetchMock = vi
                .spyOn(globalThis, 'fetch')
                .mockResolvedValue(jsonResponse({ deleted: true, id: 'pay_1' }));

            await expect(gatewayWith('parent_key').cancelPayment('pay_1')).resolves.toBeUndefined();
            const request = sentRequest(fetchMock);
            expect(request.url).toBe(`${BASE_URL}/payments/pay_1`);
            expect(request.method).toBe('DELETE');
            expect(request.body).toBeUndefined();
        });

        it('asks for the full refund of a paid charge with an empty body', async () => {
            const fetchMock = vi
                .spyOn(globalThis, 'fetch')
                .mockResolvedValue(jsonResponse({ id: 'pay_1', status: 'REFUND_REQUESTED' }));

            await expect(gatewayWith('parent_key').refundPayment('pay_1')).resolves.toBeUndefined();
            const request = sentRequest(fetchMock);
            expect(request.url).toBe(`${BASE_URL}/payments/pay_1/refund`);
            expect(request.method).toBe('POST');
            expect(request.headers['Content-Type']).toBe('application/json');
            expect(request.body).toEqual({});
        });

        it('lists the status of every refund of a charge, in the Asaas order', async () => {
            const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
                jsonResponse({
                    data: [
                        { status: 'CANCELLED', value: 6 },
                        { status: 'DONE', value: 6 },
                    ],
                })
            );

            await expect(gatewayWith('parent_key').listRefundStatuses('pay_1')).resolves.toEqual([
                'CANCELLED',
                'DONE',
            ]);
            const request = sentRequest(fetchMock);
            expect(request.url).toBe(`${BASE_URL}/payments/pay_1/refunds`);
            expect(request.method).toBe('GET');
        });

        it.each([{ data: [] }, { data: null }])(
            'reports no refund when Asaas answers %j',
            async (body) => {
                vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(body));

                await expect(
                    gatewayWith('parent_key').listRefundStatuses('pay_1')
                ).resolves.toEqual([]);
            }
        );
    });

    describe('failures in the charge and refund calls', () => {
        const calls = [
            [
                'createCustomer',
                (gateway: HttpAsaasGateway) =>
                    gateway.createCustomer({ name: 'Lucas', email: 'l@ufmg.edu.br', cpfCnpj: '1' }),
            ],
            [
                'createPixPayment',
                (gateway: HttpAsaasGateway) => gateway.createPixPayment(pixPaymentInput),
            ],
            ['getPixQrCode', (gateway: HttpAsaasGateway) => gateway.getPixQrCode('pay_1')],
            ['getPaymentStatus', (gateway: HttpAsaasGateway) => gateway.getPaymentStatus('pay_1')],
            ['cancelPayment', (gateway: HttpAsaasGateway) => gateway.cancelPayment('pay_1')],
            ['refundPayment', (gateway: HttpAsaasGateway) => gateway.refundPayment('pay_1')],
            [
                'listRefundStatuses',
                (gateway: HttpAsaasGateway) => gateway.listRefundStatuses('pay_1'),
            ],
        ] as const;

        it.each(calls)('%s refuses to call Asaas without the parent key', async (_, call) => {
            const fetchMock = vi.spyOn(globalThis, 'fetch');

            await expect(call(gatewayWith(undefined))).rejects.toBeInstanceOf(
                AsaasNotConfiguredError
            );
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it.each(calls)('%s turns an Asaas refusal into a request error', async (_, call) => {
            vi.spyOn(globalThis, 'fetch').mockResolvedValue(
                jsonResponse(
                    {
                        errors: [
                            { code: 'invalid_action', description: 'Cobrança já estornada.' },
                            { code: 'invalid_action' },
                        ],
                    },
                    400
                )
            );

            const failure = await call(gatewayWith('parent_key')).catch((error: unknown) => error);

            expect(failure).toBeInstanceOf(AsaasRequestError);
            expect((failure as AsaasRequestError).status).toBe(400);
            expect((failure as AsaasRequestError).descriptions).toEqual(['Cobrança já estornada.']);
        });

        it('lets a timeout reach the caller, which retries the charge', async () => {
            const timeout = new DOMException(
                'The operation was aborted due to timeout',
                'TimeoutError'
            );
            vi.spyOn(globalThis, 'fetch').mockRejectedValue(timeout);

            await expect(gatewayWith('parent_key').createPixPayment(pixPaymentInput)).rejects.toBe(
                timeout
            );
        });

        it('lets a network failure reach the caller, which schedules the refund again', async () => {
            const offline = new TypeError('fetch failed');
            vi.spyOn(globalThis, 'fetch').mockRejectedValue(offline);

            await expect(gatewayWith('parent_key').refundPayment('pay_1')).rejects.toBe(offline);
        });
    });
});
