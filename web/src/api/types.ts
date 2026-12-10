// Shared API types ported from src/models (original Vue app). Amounts are
// decimal strings serialized by the Go backend.

export interface ApiResponse<T> {
    readonly success: boolean;
    readonly result: T;
}

export interface ApiErrorResponse {
    readonly success: false;
    readonly errorCode: number;
    readonly errorMessage: string;
    readonly path: string;
    readonly context?: {
        readonly email?: string;
        readonly hasValidEmailVerifyToken?: boolean;
        readonly recordId?: string;
        readonly originalData?: unknown;
        readonly importedCount?: number;
        readonly totalCount?: number;
    };
}

export interface UserBasicInfo {
    readonly username: string;
    readonly email: string;
    readonly nickname: string;
    readonly avatar: string;
    readonly avatarProvider?: string;
    readonly defaultAccountId: string;
    readonly useLastReconciledTime: boolean;
    readonly transactionEditScope: number;
    readonly language: string;
    readonly defaultCurrency: string;
    readonly firstDayOfWeek: number;
    readonly fiscalYearStart: number;
    readonly calendarDisplayType: number;
    readonly dateDisplayType: number;
    readonly longDateFormat: number;
    readonly shortDateFormat: number;
    readonly longTimeFormat: number;
    readonly shortTimeFormat: number;
    readonly fiscalYearFormat: number;
    readonly currencyDisplayType: number;
    readonly numeralSystem: number;
    readonly decimalSeparator: number;
    readonly digitGroupingSymbol: number;
    readonly digitGrouping: number;
    readonly coordinateDisplayType: number;
    readonly expenseAmountColor: number;
    readonly incomeAmountColor: number;
    readonly creditCardNotificationInterval: number;
    readonly emailVerified: boolean;
}

export interface AuthResponse {
    readonly token: string;
    readonly need2FA: boolean;
    readonly user?: UserBasicInfo;
    readonly notificationContent?: string;
}

export interface RegisterResponse extends AuthResponse {
    readonly needVerifyEmail: boolean;
    readonly presetCategoriesSaved: boolean;
}

export interface UserProfileResponse extends UserBasicInfo {
    readonly noPassword?: boolean;
    readonly lastLoginAt: number;
}

export interface AccountInfoResponse {
    readonly id: string;
    readonly name: string;
    readonly parentId: string;
    readonly category: number;
    readonly type: number;
    readonly icon: string;
    readonly iconType: number;
    readonly color: string;
    readonly currency: string;
    readonly balance: string;
    readonly lastReconciledTime?: number;
    readonly comment: string;
    readonly creditCardStatementDate?: number;
    readonly creditCardLimit?: string;
    readonly creditCardBankName?: string;
    readonly creditCardCardName?: string;
    readonly creditCardLastFourDigits?: string;
    readonly creditCardExpireMonth?: number;
    readonly creditCardExpireYear?: number;
    readonly creditCardCardholderName?: string;
    readonly creditCardStatementDateIncludeTransaction?: boolean;
    readonly creditCardRepaymentDateType?: number;
    readonly creditCardRepaymentDaysAfterStatement?: number;
    readonly creditCardRepaymentDayOfMonth?: number;
    readonly creditCardStatementReminderEnabled?: boolean;
    readonly creditCardStatementEmailEnabled?: boolean;
    readonly creditCardRepaymentReminderEnabled?: boolean;
    readonly creditCardRepaymentReminderDaysBefore?: number;
    readonly creditCardNotificationMinutesOfDay?: number;
    readonly creditCardNotificationTimezoneName?: string;
    readonly creditCardNotificationTimezoneUtcOffset?: number;
    readonly creditCardIsEntityCard?: boolean;
    readonly creditCardCurrencyLimit?: string;
    readonly creditCardRepaymentStatus?: {
        readonly scheduledDate: number;
        readonly statementDate: number;
        readonly paid: boolean;
        readonly source: number;
    };
    readonly displayOrder: number;
    readonly isAsset?: boolean;
    readonly isLiability?: boolean;
    readonly hidden: boolean;
    readonly subAccounts?: AccountInfoResponse[];
}

export interface TransactionCategoryInfoResponse {
    readonly id: string;
    readonly name: string;
    readonly parentId: string;
    readonly type: number;
    readonly icon: string;
    readonly iconType: number;
    readonly color: string;
    readonly comment: string;
    readonly displayOrder: number;
    readonly hidden: boolean;
    readonly subCategories?: TransactionCategoryInfoResponse[];
}

export interface TransactionTagInfoResponse {
    readonly id: string;
    readonly name: string;
    readonly groupId: string;
    readonly displayOrder: number;
    readonly hidden: boolean;
}

// Ported from src/models/transaction_picture_info.ts (original Vue app):
// GET /pictures/:file requires a derived scoped token that only the server
// generates, so the frontend always keeps and uses the `originalUrl` values
// returned by the API responses.
export interface TransactionPictureInfoBasicResponse {
    readonly pictureId: string;
    readonly originalUrl: string;
}

export interface TransactionInfoResponse {
    readonly id: string;
    readonly timeSequenceId: string;
    readonly type: number;
    readonly categoryId: string;
    readonly category?: TransactionCategoryInfoResponse;
    readonly time: number;
    readonly utcOffset: number;
    readonly timeZone?: string;
    readonly geoLocation?: string;
    readonly sourceAccountId: string;
    readonly sourceAccount?: AccountInfoResponse;
    readonly destinationAccountId: string;
    readonly destinationAccount?: AccountInfoResponse;
    readonly sourceAmount: string;
    readonly destinationAmount: string;
    readonly hideAmount: boolean;
    readonly tagIds: string[];
    readonly tags?: TransactionTagInfoResponse[];
    readonly pictures?: TransactionPictureInfoBasicResponse[];
    readonly comment: string;
    readonly editable: boolean;
}

export interface TransactionInfoPageWrapperResponse {
    readonly items: TransactionInfoResponse[];
    readonly nextTimeSequenceId?: number;
    readonly totalCount?: number;
}

export interface TransactionInfoPageWrapperResponse2 {
    readonly items: TransactionInfoResponse[];
    readonly totalCount: number;
}

export interface TransactionAmountsResponseItemAmountInfo {
    readonly currency: string;
    readonly incomeAmount: string;
    readonly expenseAmount: string;
}

export interface TransactionAmountsResponseItem {
    readonly startTime: number;
    readonly endTime: number;
    readonly amounts: TransactionAmountsResponseItemAmountInfo[];
}

export interface TransactionDailyAmountsResponseItem {
    readonly date: string;
    readonly amounts: TransactionAmountsResponseItemAmountInfo[];
}

export interface TransactionStatisticResponseItem {
    readonly categoryId: string;
    readonly accountId: string;
    readonly relatedAccountId?: string;
    readonly relatedAccountType?: number;
    readonly amount: string;
}

export interface TransactionStatisticResponse {
    readonly startTime: number;
    readonly endTime: number;
    readonly items: TransactionStatisticResponseItem[];
}

export interface TransactionStatisticTrendsResponseItem {
    readonly year: number;
    readonly month: number; // 1-based
    readonly items: TransactionStatisticResponseItem[];
}

export interface TransactionTemplateInfoResponse extends TransactionInfoResponse {
    readonly templateType: number;
    readonly name: string;
    readonly scheduledFrequencyType?: number;
    readonly scheduledFrequency?: string;
    readonly scheduledStartDate?: string;
    readonly scheduledEndDate?: string;
    readonly scheduledAt?: number;
    readonly timeZone?: string;
    readonly displayOrder: number;
    readonly hidden: boolean;
}

export interface InsightsExplorerInfoResponse {
    readonly id: string;
    readonly name: string;
    readonly comment: string;
    readonly filter: unknown;
    readonly hidden: boolean;
    readonly displayOrder: number;
}

export const AUTH_ERROR_CODES: readonly number[] = [202001, 202002, 202003, 202004, 202005, 202006, 202012];

export function isAuthErrorCode(code: number): boolean {
    return AUTH_ERROR_CODES.includes(code);
}
