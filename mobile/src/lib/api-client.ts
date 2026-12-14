export type ApiErrorKind = 'network' | 'timeout' | 'http';

export interface ApiFieldError {
    field: string;
    message: string;
}

interface ApiErrorOptions {
    status?: number;
    serverMessage?: string;
    fieldErrors?: ApiFieldError[];
}

export class ApiError extends Error {
    readonly kind: ApiErrorKind;
    readonly status?: number;
    readonly serverMessage?: string;
    readonly fieldErrors: ApiFieldError[];

    constructor(kind: ApiErrorKind, message: string, options: ApiErrorOptions = {}) {
        super(message);
        this.name = 'ApiError';
        this.kind = kind;
        this.status = options.status;
        this.serverMessage = options.serverMessage;
        this.fieldErrors = options.fieldErrors ?? [];
    }
}

export interface SessionHandlers {
    getAccessToken: () => string | null;
    refresh: () => Promise<boolean>;
    onExpired: () => void;
}

export interface RequestOptions {
    anonymous?: boolean;
    skipSessionRefresh?: boolean;
    timeoutMs?: number;
}

export interface ApiClientOptions {
    baseUrl: string;
    useMock?: boolean;
    timeoutMs?: number;
    retries?: number;
    retryDelayMs?: number;
    mocks?: Record<string, unknown>;
    fetcher?: typeof fetch;
    session?: SessionHandlers;
}

export const CLIENT_HEADER = { 'X-Client': 'mobile' } as const;

export const DEFAULT_MOCKS: Record<string, unknown> = {
    '/health': { status: 'ok' },
    '/metrics/me': {
        driver: {
            completedRides: 0,
            passengersTransported: 0,
            averageRating: null,
            ratingCount: 0,
            totalEarnedCents: 0,
            monthlyEarningsCents: 0,
        },
        passenger: {
            completedRides: 0,
            averageRating: null,
            ratingCount: 0,
            totalSpentCents: 0,
        },
        month: {
            startAt: '2026-11-01T03:00:00.000Z',
            endAt: '2026-12-01T03:00:00.000Z',
            timeZone: 'America/Sao_Paulo',
        },
    },
    '/users/me': {
        id: '00000000-0000-4000-8000-000000000000',
        name: 'Bruno Andrade',
        email: 'bruno.andrade@pucminas.edu.br',
        phone: '31999999999',
        cpf: '52998224725',
        university: 'PUC Minas Coração Eucarístico',
        avatarUrl: null,
        status: 'active',
        offersRides: false,
        createdAt: '2026-09-01T12:00:00.000Z',
    },
};

export function getErrorMessage(error: unknown): string {
    if (error instanceof ApiError) {
        if (error.kind === 'timeout') return 'O servidor demorou para responder. Tente novamente.';
        if (error.kind === 'network') {
            return 'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.';
        }
        if (error.status !== undefined && error.status >= 500) {
            const explainsUpstreamFailure = error.status === 502 || error.status === 503;
            if (explainsUpstreamFailure && error.serverMessage) return error.serverMessage;
            return 'O servidor está com problemas. Tente novamente em instantes.';
        }
        if (error.serverMessage) return error.serverMessage;
        if (error.status === 401 || error.status === 403) {
            return 'Você não tem permissão para fazer isso.';
        }
        if (error.status === 404) return 'Não encontramos o que você procurou.';
        return 'Não foi possível concluir a operação.';
    }
    return 'Algo deu errado. Tente novamente.';
}

function readFieldErrors(body: unknown): ApiFieldError[] {
    const errors = (body as { errors?: unknown } | null)?.errors;
    if (!Array.isArray(errors)) return [];
    return errors.filter(
        (item): item is ApiFieldError =>
            typeof item?.field === 'string' && typeof item?.message === 'string'
    );
}

function readServerMessage(body: unknown): string | undefined {
    const message = (body as { message?: unknown } | null)?.message;
    return typeof message === 'string' ? message : undefined;
}

async function readBody(response: Response): Promise<unknown> {
    const text = await response.text();
    if (!text) return undefined;
    try {
        return JSON.parse(text);
    } catch {
        return undefined;
    }
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createApiClient(options: ApiClientOptions) {
    const {
        baseUrl,
        useMock = false,
        timeoutMs = 8000,
        retries = 2,
        retryDelayMs = 400,
        mocks = DEFAULT_MOCKS,
        fetcher = (...args: Parameters<typeof fetch>) => fetch(...args),
        session,
    } = options;

    const url = (path: string) => `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;

    async function rawRequest<T>(
        path: string,
        init: RequestInit,
        requestOptions: RequestOptions
    ): Promise<T> {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), requestOptions.timeoutMs ?? timeoutMs);
        const token = requestOptions.anonymous ? null : session?.getAccessToken();
        const headers: Record<string, string> = {
            Accept: 'application/json',
            ...CLIENT_HEADER,
            ...(init.headers as Record<string, string> | undefined),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        };

        try {
            const response = await fetcher(url(path), {
                ...init,
                headers,
                signal: controller.signal,
            });
            const body = await readBody(response);
            if (!response.ok) {
                throw new ApiError('http', `HTTP ${response.status}`, {
                    status: response.status,
                    serverMessage: readServerMessage(body),
                    fieldErrors: readFieldErrors(body),
                });
            }
            return body as T;
        } catch (error) {
            if (error instanceof ApiError) throw error;
            if (controller.signal.aborted) throw new ApiError('timeout', 'Request timed out');
            throw new ApiError('network', 'Network error');
        } finally {
            clearTimeout(timer);
        }
    }

    let refreshing: Promise<boolean> | null = null;

    function refreshOnce(): Promise<boolean> {
        if (!session) return Promise.resolve(false);
        refreshing ??= session.refresh().finally(() => {
            refreshing = null;
        });
        return refreshing;
    }

    async function request<T>(
        path: string,
        init: RequestInit,
        requestOptions: RequestOptions = {}
    ): Promise<T> {
        try {
            return await rawRequest<T>(path, init, requestOptions);
        } catch (error) {
            const apiError = error as ApiError;
            const canRefresh =
                apiError.status === 401 &&
                !requestOptions.anonymous &&
                !requestOptions.skipSessionRefresh;
            if (!canRefresh || !session) throw apiError;

            if (await refreshOnce()) {
                return rawRequest<T>(path, init, { ...requestOptions, skipSessionRefresh: true });
            }
            session.onExpired();
            throw apiError;
        }
    }

    const isRetryable = (error: ApiError) =>
        error.kind !== 'http' || (error.status !== undefined && error.status >= 500);

    async function get<T>(path: string, requestOptions?: RequestOptions): Promise<T> {
        if (useMock) {
            if (path in mocks) return mocks[path] as T;
            throw new ApiError('http', 'No mock data for this route', { status: 404 });
        }
        let lastError: ApiError | undefined;
        for (let attempt = 0; attempt <= retries; attempt++) {
            try {
                return await request<T>(path, { method: 'GET' }, requestOptions);
            } catch (error) {
                lastError = error as ApiError;
                if (!isRetryable(lastError) || attempt === retries) break;
                await wait(retryDelayMs * 2 ** attempt);
            }
        }
        throw lastError;
    }

    async function send<T>(
        method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
        path: string,
        body?: unknown,
        requestOptions?: RequestOptions
    ): Promise<T> {
        if (useMock) throw new ApiError('network', 'Mock mode does not accept writes');
        const isForm = body instanceof FormData;
        return request<T>(
            path,
            {
                method,
                headers: body === undefined || isForm ? {} : { 'Content-Type': 'application/json' },
                body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
            },
            requestOptions
        );
    }

    return {
        get,
        post: <T>(path: string, body?: unknown, requestOptions?: RequestOptions) =>
            send<T>('POST', path, body, requestOptions),
        put: <T>(path: string, body?: unknown, requestOptions?: RequestOptions) =>
            send<T>('PUT', path, body, requestOptions),
        patch: <T>(path: string, body?: unknown, requestOptions?: RequestOptions) =>
            send<T>('PATCH', path, body, requestOptions),
        delete: <T>(path: string, body?: unknown, requestOptions?: RequestOptions) =>
            send<T>('DELETE', path, body, requestOptions),
    };
}

export type ApiClient = ReturnType<typeof createApiClient>;
