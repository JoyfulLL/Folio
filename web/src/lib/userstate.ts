import CryptoJS from 'crypto-js';

const sha256 = CryptoJS.SHA256;
const aes = CryptoJS.AES;
const utf8 = CryptoJS.enc.Utf8;

import type { ApplicationLockState, WebAuthnConfig } from '@/core/setting.ts';
import type { UserBasicInfo } from '@/models/user.ts';
import type { TransactionDraft } from '@/models/transaction.ts';

import { isString, isObject } from './common.ts';
import { isEnableApplicationLock } from './settings.ts';
import { clearAllUserCaches } from './cache.ts';
import logger from './logger.ts';

const appLockSecretBaseStringPrefix: string = 'FOLIO_LOCK_SECRET_';

const tokenLocalStorageKey: string = 'folio_user_token';
const webauthnConfigLocalStorageKey: string = 'folio_user_webauthn_config';
const userInfoLocalStorageKey: string = 'folio_user_info';
const transactionDraftLocalStorageKey: string = 'folio_user_draft_transaction';

const tokenSessionStorageKey: string = 'folio_user_session_token';
const encryptedTokenSessionStorageKey: string = 'folio_user_session_encrypted_token';
const appLockStateSessionStorageKey: string = 'folio_user_app_lock_state'; // { 'username': '', secret: '' }

function safeGetLocal(key: string): string | null {
    if (typeof localStorage === 'undefined') {
        return null;
    }

    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

function safeGetSession(key: string): string | null {
    if (typeof sessionStorage === 'undefined') {
        return null;
    }

    try {
        return sessionStorage.getItem(key);
    } catch {
        return null;
    }
}

function getAppLockSecret(pinCode: string): string {
    const hashedPinCode = sha256(appLockSecretBaseStringPrefix + pinCode).toString();
    return hashedPinCode.substring(0, 24); // put secret into user id of webauthn (user id total length must less 64 bytes)
}

function getEncryptedToken(token: string, appLockState: ApplicationLockState): string {
    const key = sha256(`${appLockSecretBaseStringPrefix}|${appLockState.username}|${appLockState.secret}`).toString();
    return aes.encrypt(token, key).toString();
}

function getDecryptedToken(encryptedToken: string, appLockState: ApplicationLockState): string {
    const key = sha256(`${appLockSecretBaseStringPrefix}|${appLockState.username}|${appLockState.secret}`).toString();
    const bytes = aes.decrypt(encryptedToken, key);
    return bytes.toString(utf8);
}

export function isUserLogined(): boolean {
    return !!safeGetLocal(tokenLocalStorageKey);
}

export function isUserUnlocked(): boolean {
    if (!isUserLogined()) {
        return false;
    }

    if (!isEnableApplicationLock()) {
        return true;
    }

    return !!safeGetSession(appLockStateSessionStorageKey) && !!safeGetSession(tokenSessionStorageKey);
}

export function hasUserAppLockState(): boolean {
    return !!getUserAppLockState();
}

export function getUserAppLockState(): ApplicationLockState | null {
    const data = safeGetSession(appLockStateSessionStorageKey);

    if (!data) {
        return null;
    }

    let appLockState: ApplicationLockState;

    try {
        appLockState = JSON.parse(data) as ApplicationLockState;
    } catch (ex) {
        logger.warn('app lock state in session storage is invalid', ex);
        sessionStorage.removeItem(appLockStateSessionStorageKey);
        return null;
    }

    if (!appLockState || !appLockState.username || !appLockState.secret) {
        return null;
    }

    return appLockState;
}

export function unlockTokenByWebAuthn(credentialId: string, userName: string, userSecret: string): boolean {
    const webauthnConfigData = safeGetLocal(webauthnConfigLocalStorageKey);

    if (!webauthnConfigData) {
        throw new Error('WebAuthn credential is not set');
    }

    const webauthnConfig = JSON.parse(webauthnConfigData) as WebAuthnConfig;

    if (webauthnConfig.credentialId !== credentialId) {
        throw new Error('WebAuthn credential is invalid');
    }

    const encryptedToken = safeGetLocal(tokenLocalStorageKey);

    if (!encryptedToken) {
        throw new Error('No token in local storage');
    }

    const appLockState: ApplicationLockState = {
        username: userName,
        secret: userSecret
    };
    const token = getDecryptedToken(encryptedToken, appLockState);

    if (!token || token.length < 8) { // v2 prefix "folio-tk-"
        throw new Error('Failed to decrypt token');
    }

    sessionStorage.setItem(appLockStateSessionStorageKey, JSON.stringify(appLockState));
    sessionStorage.setItem(encryptedTokenSessionStorageKey, encryptedToken);
    sessionStorage.setItem(tokenSessionStorageKey, token);
    return true;
}

export function unlockTokenByPinCode(userName: string, pinCode: string): boolean {
    const encryptedToken = safeGetLocal(tokenLocalStorageKey);

    if (!encryptedToken) {
        throw new Error('No token in local storage');
    }

    const appLockState: ApplicationLockState = {
        username: userName,
        secret: getAppLockSecret(pinCode)
    };
    const token = getDecryptedToken(encryptedToken, appLockState);

    if (!token || token.length < 8) { // v2 prefix "folio-tk-"
        throw new Error('Failed to decrypt token');
    }

    sessionStorage.setItem(appLockStateSessionStorageKey, JSON.stringify(appLockState));
    sessionStorage.setItem(encryptedTokenSessionStorageKey, encryptedToken);
    sessionStorage.setItem(tokenSessionStorageKey, token);
    return true;
}

export function encryptToken(userName: string, pinCode: string): void {
    const token = safeGetLocal(tokenLocalStorageKey);

    if (!token) {
        throw new Error('No token in local storage');
    }

    const appLockState: ApplicationLockState = {
        username: userName,
        secret: getAppLockSecret(pinCode)
    };
    const encryptedToken = getEncryptedToken(token, appLockState);

    sessionStorage.setItem(appLockStateSessionStorageKey, JSON.stringify(appLockState));
    sessionStorage.setItem(encryptedTokenSessionStorageKey, encryptedToken);
    sessionStorage.setItem(tokenSessionStorageKey, token);
    localStorage.setItem(tokenLocalStorageKey, encryptedToken);
}

export function decryptToken(): void {
    const token = safeGetSession(tokenSessionStorageKey);

    if (!token) {
        throw new Error('No token in session storage');
    }

    localStorage.setItem(tokenLocalStorageKey, token);
    sessionStorage.removeItem(tokenSessionStorageKey);
    sessionStorage.removeItem(encryptedTokenSessionStorageKey);
    sessionStorage.removeItem(appLockStateSessionStorageKey);
}

export function isCorrectPinCode(pinCode: string): boolean {
    const secret = getAppLockSecret(pinCode);
    const appLockState = getUserAppLockState();

    if (!appLockState) {
        return false;
    }

    return appLockState && secret === appLockState.secret;
}

export function getCurrentToken(): string | null {
    if (isEnableApplicationLock()) {
        const usedEncryptedToken = safeGetSession(encryptedTokenSessionStorageKey);
        const currentEncryptedToken = safeGetLocal(tokenLocalStorageKey);

        if (!usedEncryptedToken || !currentEncryptedToken) {
            return null;
        }

        if (usedEncryptedToken === currentEncryptedToken) {
            return safeGetSession(tokenSessionStorageKey);
        }

        // re-decrypt token
        logger.warn(`encrypted token in local storage does not equal to the one in session storage, need to re-decrypt`);

        const appLockState = getUserAppLockState();

        if (!appLockState) {
            return null;
        }

        const token = getDecryptedToken(currentEncryptedToken, appLockState);

        sessionStorage.setItem(encryptedTokenSessionStorageKey, currentEncryptedToken);
        sessionStorage.setItem(tokenSessionStorageKey, token);

        return token;
    } else {
        return safeGetLocal(tokenLocalStorageKey);
    }
}

export function updateCurrentToken(token: string): void {
    if (isString(token)) {
        if (isEnableApplicationLock() && hasUserAppLockState()) {
            const appLockState = getUserAppLockState();
            const encryptedToken = getEncryptedToken(token, appLockState as ApplicationLockState);

            sessionStorage.setItem(encryptedTokenSessionStorageKey, encryptedToken);
            sessionStorage.setItem(tokenSessionStorageKey, token);
            localStorage.setItem(tokenLocalStorageKey, encryptedToken);
        } else {
            localStorage.setItem(tokenLocalStorageKey, token);
        }
    }
}

export function hasWebAuthnConfig(): boolean {
    return !!getWebAuthnCredentialId();
}

export function getWebAuthnCredentialId(): string | undefined {
    const webauthnConfigData = safeGetLocal(webauthnConfigLocalStorageKey);

    if (!webauthnConfigData) {
        return undefined;
    }

    try {
        const webauthnConfig = JSON.parse(webauthnConfigData) as WebAuthnConfig;
        return webauthnConfig.credentialId;
    } catch (ex) {
        logger.warn('webauthn config in local storage is invalid', ex);
        localStorage.removeItem(webauthnConfigLocalStorageKey);
        return undefined;
    }
}

export function saveWebAuthnConfig(credentialId: string): void {
    const webAuthnConfig: WebAuthnConfig = {
        credentialId: credentialId
    };

    localStorage.setItem(webauthnConfigLocalStorageKey, JSON.stringify(webAuthnConfig));
}

export function clearWebAuthnConfig(): void {
    localStorage.removeItem(webauthnConfigLocalStorageKey);
}

export function getCurrentUserInfo(): UserBasicInfo | null {
    const data = safeGetLocal(userInfoLocalStorageKey);

    if (!data) {
        return null;
    }

    try {
        return JSON.parse(data) as UserBasicInfo;
    } catch (ex) {
        logger.warn('user info in local storage is invalid', ex);
        localStorage.removeItem(userInfoLocalStorageKey);
        return null;
    }
}

export function updateCurrentUserInfo(user: UserBasicInfo): void {
    if (isObject(user)) {
        // trim token in the user avatar url
        const storedUser = { ...user };

        if (storedUser.avatar && isString(storedUser.avatar)) {
            const avatarUrl = new URL(storedUser.avatar);

            if (avatarUrl.searchParams.has('token')) {
                avatarUrl.searchParams.delete('token');
                storedUser.avatar = avatarUrl.toString();
            }
        }

        localStorage.setItem(userInfoLocalStorageKey, JSON.stringify(storedUser));
    }
}

export function clearCurrentUserInfo(): void {
    localStorage.removeItem(userInfoLocalStorageKey);
}

export function getUserTransactionDraft(): TransactionDraft | null {
    let data = safeGetLocal(transactionDraftLocalStorageKey);

    if (!data) {
        return null;
    }

    try {
        if (isEnableApplicationLock()) {
            const appLockState = getUserAppLockState();

            if (!appLockState) {
                return null;
            }

            data = getDecryptedToken(data, appLockState);
        }

        return JSON.parse(data) as TransactionDraft;
    } catch (ex) {
        logger.warn('transaction draft in local storage is invalid', ex);
        localStorage.removeItem(transactionDraftLocalStorageKey);
        return null;
    }
}

export function updateUserTransactionDraft(transaction?: TransactionDraft | null): void {
    if (!isObject(transaction)) {
        return;
    }

    let data = JSON.stringify(transaction);

    if (isEnableApplicationLock()) {
        const appLockState = getUserAppLockState();

        if (!appLockState) {
            return;
        }

        data = getEncryptedToken(data, appLockState);
    }

    localStorage.setItem(transactionDraftLocalStorageKey, data);
}

export function clearUserTransactionDraft(): void {
    localStorage.removeItem(transactionDraftLocalStorageKey);
}

export function clearCurrentSessionToken(): void {
    sessionStorage.removeItem(tokenSessionStorageKey);
    sessionStorage.removeItem(encryptedTokenSessionStorageKey);
    sessionStorage.removeItem(appLockStateSessionStorageKey);
}

export function clearCurrentTokenAndUserInfo(clearAppLockState: boolean): void {
    clearAllUserCaches().catch(error => {
        logger.warn('failed to clear user caches', error);
    });

    if (clearAppLockState) {
        sessionStorage.removeItem(appLockStateSessionStorageKey);
    }

    sessionStorage.removeItem(tokenSessionStorageKey);
    sessionStorage.removeItem(encryptedTokenSessionStorageKey);
    localStorage.removeItem(tokenLocalStorageKey);
    clearUserTransactionDraft();
    clearCurrentUserInfo();
}
