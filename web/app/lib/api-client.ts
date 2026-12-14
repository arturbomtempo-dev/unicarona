import axios, { type AxiosAdapter, type AxiosRequestConfig } from 'axios';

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

export interface ApiClientOptions {
    baseUrl: string;
    useMock?: boolean;
    timeoutMs?: number;
    retries?: number;
    retryDelayMs?: number;
    mocks?: Record<string, unknown>;
    adapter?: AxiosAdapter;
    headers?: () => Record<string, string>;
    onSetCookie?: (cookies: string[]) => void;
    onSessionExpired?: () => void | Promise<void>;
}

export interface RequestOptions {
    skipSessionRefresh?: boolean;
}

export const SESSION_REFRESH_PATH = '/auth/refresh';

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

const TIMEOUT_CODES = new Set(['ECONNABORTED', 'ETIMEDOUT']);

export function getErrorMessage(error: unknown): string {
    if (error instanceof ApiError) {
        if (error.kind === 'timeout') return 'O servidor demorou para responder. Tente novamente.';
        if (error.kind === 'network') {
            return 'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.';
        }
        if (error.status !== undefined && error.status >= 500) {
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

function readFieldErrors(data: unknown): ApiFieldError[] {
    const errors = (data as { errors?: unknown } | undefined)?.errors;
    if (!Array.isArray(errors)) return [];
    return errors.filter(
        (item): item is ApiFieldError =>
            typeof item?.field === 'string' && typeof item?.message === 'string'
    );
}

function readServerMessage(data: unknown): string | undefined {
    const message = (data as { message?: unknown } | undefined)?.message;
    return typeof message === 'string' ? message : undefined;
}

export function toApiError(error: unknown): ApiError {
    if (error instanceof ApiError) return error;

    if (axios.isAxiosError(error)) {
        if (error.response) {
            const { status, data } = error.response;
            return new ApiError('http', `HTTP ${status}`, {
                status,
                serverMessage: readServerMessage(data),
                fieldErrors: readFieldErrors(data),
            });
        }
        if (error.code && TIMEOUT_CODES.has(error.code)) {
            return new ApiError('timeout', 'Request timed out');
        }
    }

    return new ApiError('network', 'Network error');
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
        adapter,
        headers,
        onSetCookie,
        onSessionExpired,
    } = options;

    const http = axios.create({
        baseURL: baseUrl.replace(/\/+$/, ''),
        timeout: timeoutMs,
        withCredentials: true,
        headers: { Accept: 'application/json' },
        ...(adapter ? { adapter } : {}),
    });

    if (headers) {
        http.interceptors.request.use((config) => {
            config.headers.set(headers());
            return config;
        });
    }

    if (onSetCookie) {
        const forwardCookies = (value: unknown) => {
            if (Array.isArray(value) && value.length > 0) onSetCookie(value as string[]);
        };
        http.interceptors.response.use(
            (response) => {
                forwardCookies(response.headers['set-cookie']);
                return response;
            },
            (error: unknown) => {
                if (axios.isAxiosError(error))
                    forwardCookies(error.response?.headers['set-cookie']);
                return Promise.reject(error);
            }
        );
    }

    let refreshing: Promise<boolean> | null = null;

    function refreshSession(): Promise<boolean> {
        refreshing ??= http
            .post(SESSION_REFRESH_PATH)
            .then(
                () => true,
                () => false
            )
            .finally(() => {
                refreshing = null;
            });
        return refreshing;
    }

    async function request<T>(
        config: AxiosRequestConfig,
        options: RequestOptions = {}
    ): Promise<T> {
        try {
            const response = await http.request<T>(config);
            return response.data;
        } catch (error) {
            const apiError = toApiError(error);
            if (apiError.status !== 401 || options.skipSessionRefresh) throw apiError;

            if (await refreshSession()) {
                return request<T>(config, { skipSessionRefresh: true });
            }
            await onSessionExpired?.();
            throw apiError;
        }
    }

    const isRetryable = (error: ApiError) =>
        error.kind !== 'http' || (error.status !== undefined && error.status >= 500);

    async function get<T>(path: string, options?: RequestOptions): Promise<T> {
        if (useMock) {
            if (path in mocks) return mocks[path] as T;
            throw new ApiError('http', 'No mock data for this route', { status: 404 });
        }
        let lastError: ApiError | undefined;
        for (let attempt = 0; attempt <= retries; attempt++) {
            try {
                return await request<T>({ method: 'GET', url: path }, options);
            } catch (error) {
                lastError = error as ApiError;
                if (!isRetryable(lastError) || attempt === retries) break;
                await wait(retryDelayMs * 2 ** attempt);
            }
        }
        throw lastError;
    }

    function send<T>(
        method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
        path: string,
        body?: unknown,
        options?: RequestOptions
    ): Promise<T> {
        if (useMock) {
            return Promise.reject(new ApiError('network', 'Mock mode does not accept writes'));
        }
        return request<T>({ method, url: path, data: body }, options);
    }

    return {
        get,
        post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
            send<T>('POST', path, body, options),
        put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
            send<T>('PUT', path, body, options),
        patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
            send<T>('PATCH', path, body, options),
        delete: <T>(path: string, options?: RequestOptions) =>
            send<T>('DELETE', path, undefined, options),
    };
}

export type ApiClient = ReturnType<typeof createApiClient>;
