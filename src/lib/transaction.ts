import { CategoryType } from '@/core/category.ts';
import { TransactionType } from '@/core/transaction.ts';
import { Account } from '@/models/account.ts';
import { TransactionCategory } from '@/models/transaction_category.ts';
import { TransactionTag } from '@/models/transaction_tag.ts';
import { TransactionPicture, type TransactionPictureInfoBasicResponse } from '@/models/transaction_picture_info.ts';
import { Transaction } from '@/models/transaction.ts';

import {
    isDefined,
    isNumber
} from './common.ts';
import {
    getTimezoneOffsetMinutes
} from './datetime.ts';
import {
    categoryTypeToTransactionType,
    isSubCategoryIdAvailable,
    getFirstVisibleCategoryId,
    getFirstAvailableSubCategoryId
} from './category.ts';

export interface SetTransactionOptions {
    time?: number;
    type?: number;
    categoryId?: string;
    accountId?: string;
    destinationAccountId?: string;
    amount?: number;
    destinationAmount?: number;
    tagIds?: string;
    comment?: string;
}

export type TransactionBalanceAccountSide = 'source' | 'destination';

export function getTransactionBalanceAccountSide(transaction: Transaction, selectedAccountIds: Record<string, boolean>, selectedAccountCount: number): TransactionBalanceAccountSide {
    if (transaction.type !== TransactionType.Transfer || !transaction.sourceAccount || !transaction.destinationAccount) {
        return 'source';
    }

    if (transaction.sourceAccount.id === transaction.destinationAccount.id || selectedAccountCount < 1) {
        return 'source';
    }

    const sourceSelected = !!selectedAccountIds[transaction.sourceAccount.id] || !!selectedAccountIds[transaction.sourceAccount.parentId];
    const destinationSelected = !!selectedAccountIds[transaction.destinationAccount.id] || !!selectedAccountIds[transaction.destinationAccount.parentId];

    return destinationSelected && !sourceSelected ? 'destination' : 'source';
}

export function* allTransactionPictures(transactions: Transaction[]): Iterable<[Transaction, TransactionPictureInfoBasicResponse]> {
    for (const transaction of transactions) {
        if (transaction.pictures) {
            for (const pictureInfo of transaction.pictures) {
                yield [transaction, pictureInfo];
            }
        }
    }
}

export function setTransactionModelByTransaction(transaction: Transaction, transaction2: Transaction | null | undefined, allCategories: Record<number, TransactionCategory[]>, allCategoriesMap: Record<string, TransactionCategory>, allVisibleAccounts: Account[], allAccountsMap: Record<string, Account>, allTagsMap: Record<string, TransactionTag>, defaultAccountId: string, options: SetTransactionOptions, setContextData: boolean): void {
    if (isDefined(options.time)) {
        transaction.time = options.time;
        transaction.utcOffset = getTimezoneOffsetMinutes(transaction.time, transaction.timeZone);
    }

    if (options.type === TransactionType.Income || options.type === TransactionType.Expense || options.type === TransactionType.Transfer) {
        transaction.type = options.type;
    } else if (!options.type && options.categoryId && options.categoryId !== '0' && allCategoriesMap[options.categoryId]) {
        const category = allCategoriesMap[options.categoryId] as TransactionCategory;
        const type = categoryTypeToTransactionType(category.type);

        if (isNumber(type)) {
            transaction.type = type;
        }
    }

    if (isDefined(options.amount)) {
        transaction.sourceAmount = options.amount;
    }

    if (isDefined(options.destinationAmount)) {
        transaction.destinationAmount = options.destinationAmount;
    }

    if (allCategories[CategoryType.Expense] &&
        allCategories[CategoryType.Expense].length) {
        if (options.categoryId && options.categoryId !== '0') {
            if (isSubCategoryIdAvailable(allCategories[CategoryType.Expense], options.categoryId)) {
                transaction.expenseCategoryId = options.categoryId;
            } else {
                transaction.expenseCategoryId = getFirstAvailableSubCategoryId(allCategories[CategoryType.Expense], options.categoryId);
            }
        }

        if (!transaction.expenseCategoryId) {
            transaction.expenseCategoryId = getFirstVisibleCategoryId(allCategories[CategoryType.Expense]);
        }
    }

    if (allCategories[CategoryType.Income] &&
        allCategories[CategoryType.Income].length) {
        if (options.categoryId && options.categoryId !== '0') {
            if (isSubCategoryIdAvailable(allCategories[CategoryType.Income], options.categoryId)) {
                transaction.incomeCategoryId = options.categoryId;
            } else {
                transaction.incomeCategoryId = getFirstAvailableSubCategoryId(allCategories[CategoryType.Income], options.categoryId);
            }
        }

        if (!transaction.incomeCategoryId) {
            transaction.incomeCategoryId = getFirstVisibleCategoryId(allCategories[CategoryType.Income]);
        }
    }

    if (allCategories[CategoryType.Transfer] &&
        allCategories[CategoryType.Transfer].length) {
        if (options.categoryId && options.categoryId !== '0') {
            if (isSubCategoryIdAvailable(allCategories[CategoryType.Transfer], options.categoryId)) {
                transaction.transferCategoryId = options.categoryId;
            } else {
                transaction.transferCategoryId = getFirstAvailableSubCategoryId(allCategories[CategoryType.Transfer], options.categoryId);
            }
        }

        if (!transaction.transferCategoryId) {
            transaction.transferCategoryId = getFirstVisibleCategoryId(allCategories[CategoryType.Transfer]);
        }
    }

    if (allVisibleAccounts.length) {
        if (options.accountId && options.accountId !== '0') {
            for (const account of allVisibleAccounts) {
                if (account.id === options.accountId) {
                    transaction.sourceAccountId = options.accountId;
                    transaction.destinationAccountId = options.accountId;
                    break;
                }
            }
        }

        if (options.destinationAccountId && options.destinationAccountId !== '0') {
            for (const account of allVisibleAccounts) {
                if (account.id === options.destinationAccountId) {
                    transaction.destinationAccountId = options.destinationAccountId;
                    break;
                }
            }
        }

        if (!transaction.sourceAccountId) {
            if (defaultAccountId && allAccountsMap[defaultAccountId] && !allAccountsMap[defaultAccountId].hidden) {
                transaction.sourceAccountId = defaultAccountId;
            } else {
                transaction.sourceAccountId = allVisibleAccounts[0]!.id;
            }
        }

        if (!transaction.destinationAccountId) {
            if (defaultAccountId && allAccountsMap[defaultAccountId] && !allAccountsMap[defaultAccountId].hidden) {
                transaction.destinationAccountId = defaultAccountId;
            } else {
                transaction.destinationAccountId = allVisibleAccounts[0]!.id;
            }
        }
    }

    if (allTagsMap && options.tagIds) {
        const tagIds = options.tagIds.split(',');
        const finalTagIds = [];

        for (const tagId of tagIds) {
            const tag = allTagsMap[tagId];

            if (tag && !tag.hidden) {
                finalTagIds.push(tag.id);
            }
        }

        transaction.tagIds = finalTagIds;
    }

    if (options.comment) {
        transaction.comment = options.comment;
    }

    if (transaction2) {
        if (setContextData) {
            transaction.id = transaction2.id;
        }

        transaction.type = transaction2.type;

        if (transaction.type === TransactionType.Expense) {
            transaction.expenseCategoryId = transaction2.categoryId || '';
        } else if (transaction.type === TransactionType.Income) {
            transaction.incomeCategoryId = transaction2.categoryId || '';
        } else if (transaction.type === TransactionType.Transfer) {
            transaction.transferCategoryId = transaction2.categoryId || '';
        }

        if (setContextData) {
            transaction.time = transaction2.time;
            transaction.timeZone = transaction2.timeZone;
            transaction.utcOffset = transaction2.utcOffset;
        }

        transaction.sourceAccountId = transaction2.sourceAccountId;

        if (transaction2.destinationAccountId) {
            transaction.destinationAccountId = transaction2.destinationAccountId;
        } else {
            transaction.destinationAccountId = '';
        }

        transaction.sourceAmount = transaction2.sourceAmount;

        if (transaction2.destinationAmount) {
            transaction.destinationAmount = transaction2.destinationAmount;
        } else {
            transaction.destinationAmount = 0;
        }

        transaction.hideAmount = transaction2.hideAmount;
        transaction.tagIds = transaction2.tagIds ? [...transaction2.tagIds] : [];
        transaction.setPictures(TransactionPicture.ofMulti(transaction2.pictures || []));

        transaction.comment = transaction2.comment;

        if (setContextData) {
            transaction.setGeoLocation(transaction2.geoLocation);
            // refund fields are only loaded in transaction detail, they are not part of a new transaction
            transaction.originalTransactionId = transaction2.originalTransactionId;
            transaction.originalTransaction = transaction2.originalTransaction;
            transaction.refundedAmount = transaction2.refundedAmount;
            transaction.refunds = transaction2.refunds;
        }
    }
}

// Returns the amount which can still be refunded for an expense transaction (original amount minus refunded amount)
export function getTransactionRefundableAmount(transaction: Transaction): number {
    if (transaction.type !== TransactionType.Expense) {
        return 0;
    }

    return Math.max(0, transaction.sourceAmount - transaction.refundedAmount);
}

// Only an editable expense transaction with remaining refundable amount can be refunded
export function isTransactionRefundable(transaction: Transaction): boolean {
    return transaction.type === TransactionType.Expense && transaction.editable && getTransactionRefundableAmount(transaction) > 0;
}

// Turns a new transaction model into a refund transaction of the specified original expense transaction.
// The category is not changed here, it is the default income category of the edit form.
export function setTransactionModelAsRefund(transaction: Transaction, originalTransaction: Transaction, time: number, timeZone: string): void {
    transaction.type = TransactionType.Income;
    transaction.time = time;
    transaction.timeZone = timeZone;
    transaction.utcOffset = getTimezoneOffsetMinutes(time, timeZone);
    transaction.sourceAccountId = originalTransaction.sourceAccountId;
    transaction.destinationAccountId = '';
    transaction.sourceAmount = getTransactionRefundableAmount(originalTransaction);
    transaction.destinationAmount = 0;
    transaction.hideAmount = originalTransaction.hideAmount;
    transaction.comment = originalTransaction.comment;
    transaction.tagIds = [];
    transaction.clearPictures();
    transaction.removeGeoLocation();
    transaction.originalTransaction = undefined;
    transaction.refundedAmount = 0;
    transaction.refunds = undefined;
    transaction.originalTransactionId = originalTransaction.id;
}
