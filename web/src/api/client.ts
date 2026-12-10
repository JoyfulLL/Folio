import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import { getBasePath } from '@/lib/web';
import { getCurrentToken } from '@/lib/userstate';
import { useAuthStore } from '@/stores/auth';
import { isAuthErrorCode, type ApiErrorResponse, type ApiResponse } from './types';

export class ApiError extends Error {
    readonly errorCode: number;
    readonly errorMessage: string;
    readonly context?: ApiErrorResponse['context'];

    constructor(errorCode: number, errorMessage: string, context?: ApiErrorResponse['context']) {
        super(errorMessage);
        this.name = 'ApiError';
        this.errorCode = errorCode;
        this.errorMessage = errorMessage;
        this.context = context;
    }
}

const http = axios.create({
    baseURL: `${getBasePath()}/api`,
    timeout: 15000,
    headers: {
        'Accept-Language': 'en',
    },
});

http.interceptors.request.use((config) => {
    const noAuth = (config as InternalAxiosRequestConfig & { noAuth?: boolean }).noAuth;

    if (!noAuth) {
        const token = getCurrentToken();

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
    }

    config.headers['X-Timezone-Offset'] = String(-new Date().getTimezoneOffset());

    const timezoneName = Intl.DateTimeFormat().resolvedOptions().timeZone;

    if (timezoneName) {
        config.headers['X-Timezone-Name'] = timezoneName;
    }

    return config;
});

http.interceptors.response.use(
    (response) => response,
    (error: AxiosError<ApiErrorResponse>) => {
        if (error.response?.data?.errorCode) {
            const { errorCode, errorMessage, context } = error.response.data;

            if (isAuthErrorCode(errorCode)) {
                useAuthStore.getState().clearSession();
            }

            throw new ApiError(errorCode, errorMessage, context);
        }

        throw new ApiError(-1, error.message);
    },
);

interface RequestOptions extends AxiosRequestConfig {
    noAuth?: boolean;
}

export async function request<T>(
    method: 'get' | 'post' | 'put' | 'patch' | 'delete',
    url: string,
    data?: unknown,
    options: RequestOptions = {},
): Promise<T> {
    const config: RequestOptions = {
        method,
        url,
        data: method === 'get' ? undefined : data,
        params: method === 'get' ? data : undefined,
        noAuth: options.noAuth,
        timeout: options.timeout,
        headers: options.headers,
    };

    const response = await http.request<ApiResponse<T>>(config);

    return response.data.result;
}

export async function uploadRequest<T>(url: string, formData: FormData, options: RequestOptions = {}): Promise<T> {
    return request<T>('post', url, formData, {
        ...options,
        timeout: options.timeout ?? 30000,
        headers: { 'Content-Type': 'multipart/form-data', ...options.headers },
    });
}
