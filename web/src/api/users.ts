import { request, uploadRequest } from './client';
import type { AuthResponse, RegisterResponse, UserBasicInfo, UserProfileResponse } from './types';

export interface LoginRequest {
    loginName: string;
    password: string;
}

export interface LocalizedPresetSubCategory {
    name: string;
    type: number;
    icon: string;
    iconType: number;
    color: string;
}

export interface LocalizedPresetCategory {
    name: string;
    type: number;
    icon: string;
    iconType: number;
    color: string;
    subCategories: LocalizedPresetSubCategory[];
}

export interface RegisterRequest {
    username: string;
    email: string;
    nickname: string;
    password: string;
    language: string;
    defaultCurrency: string;
    firstDayOfWeek: number;
    categories: LocalizedPresetCategory[];
}

export interface UserProfileUpdateRequest {
    email?: string;
    nickname?: string;
    password?: string;
    oldPassword?: string;
    defaultAccountId?: string;
    useLastReconciledTime?: boolean;
    transactionEditScope?: number;
    language?: string;
    defaultCurrency?: string;
    firstDayOfWeek?: number;
    fiscalYearStart?: number;
    calendarDisplayType?: number;
    dateDisplayType?: number;
    longDateFormat?: number;
    shortDateFormat?: number;
    longTimeFormat?: number;
    shortTimeFormat?: number;
    fiscalYearFormat?: number;
    currencyDisplayType?: number;
    numeralSystem?: number;
    decimalSeparator?: number;
    digitGroupingSymbol?: number;
    digitGrouping?: number;
    coordinateDisplayType?: number;
    expenseAmountColor?: number;
    incomeAmountColor?: number;
    creditCardNotificationInterval?: number;
}

export function authorize(data: LoginRequest): Promise<AuthResponse> {
    return request<AuthResponse>('post', 'authorize.json', data, { noAuth: true });
}

export function authorize2FA(passcode: string, token: string): Promise<AuthResponse> {
    return request<AuthResponse>(
        'post',
        '2fa/authorize.json',
        { passcode },
        { noAuth: true, headers: { Authorization: `Bearer ${token}` } },
    );
}

export function register(data: RegisterRequest): Promise<RegisterResponse> {
    return request<RegisterResponse>('post', 'register.json', data, { noAuth: true });
}

export function logout(): Promise<boolean> {
    return request<boolean>('get', 'logout.json');
}

export function verifyEmail(token: string): Promise<boolean> {
    return request<boolean>('post', `verify_email/by_token.json?token=${encodeURIComponent(token)}`, {}, { noAuth: true });
}

export function resendVerifyEmail(email: string, password: string): Promise<boolean> {
    return request<boolean>('post', 'verify_email/resend.json', { email, password }, { noAuth: true });
}

export function requestResetPassword(email: string): Promise<boolean> {
    return request<boolean>('post', 'forget_password/request.json', { email }, { noAuth: true });
}

export function resetPassword(email: string, token: string, password: string): Promise<boolean> {
    return request<boolean>(
        'post',
        `forget_password/reset/by_token.json?token=${encodeURIComponent(token)}`,
        { email, password },
        { noAuth: true },
    );
}

export function getUserProfile(): Promise<UserProfileResponse> {
    return request<UserProfileResponse>('get', 'v1/users/profile/get.json');
}

export function updateUserProfile(data: UserProfileUpdateRequest): Promise<{ user: UserBasicInfo; newToken?: string }> {
    return request<{ user: UserBasicInfo; newToken?: string }>('post', 'v1/users/profile/update.json', data);
}

// Mirrors the original Vue app (src/lib/services.ts): the avatar file is the
// multipart field "avatar" of v1/users/avatar/update.json and both update and
// remove return the refreshed user profile, whose `avatar` field is a fresh
// GET /avatar/:uid.:ext URL with a server-generated scoped token.
export function updateAvatar(avatarFile: File): Promise<UserProfileResponse> {
    const formData = new FormData();
    formData.append('avatar', avatarFile);

    return uploadRequest<UserProfileResponse>('v1/users/avatar/update.json', formData);
}

export function removeAvatar(): Promise<UserProfileResponse> {
    return request<UserProfileResponse>('post', 'v1/users/avatar/remove.json');
}
