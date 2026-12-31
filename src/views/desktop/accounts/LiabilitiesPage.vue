<template>
    <main-page-layout nav-items-class="account-category-tabs my-3">
        <template #nav-items>
            <div class="mx-2 mb-2">
                <span class="text-body-medium">{{ tt('Net assets') }}</span>
                <div class="text-body-large text-primary text-truncate mt-1 mb-2">
                    <span v-if="!loading || allAccountCount > 0">{{ netAssets }}</span>
                    <span v-else-if="loading && allAccountCount <= 0">
                        <v-skeleton-loader class="skeleton-no-margin mt-1 mb-2" type="text" :loading="true"></v-skeleton-loader>
                    </span>
                </div>
                <router-link class="account-summary-link" to="/account/liabilities">
                    <span class="text-body-medium">{{ tt('Total liabilities') }}</span>
                    <div class="text-body-large text-expense text-truncate mt-1 mb-2">
                        <span v-if="!loading || allAccountCount > 0">{{ totalLiabilities }}</span>
                        <span v-else-if="loading && allAccountCount <= 0">
                            <v-skeleton-loader class="skeleton-no-margin mt-1 mb-1" type="text" :loading="true"></v-skeleton-loader>
                        </span>
                    </div>
                </router-link>
                <span class="text-body-medium">{{ tt('Total assets') }}</span>
                <div class="text-body-large mt-1">
                    <span v-if="!loading || allAccountCount > 0">{{ totalAssets }}</span>
                    <span v-else-if="loading && allAccountCount <= 0">
                        <v-skeleton-loader class="skeleton-no-margin mt-3 mb-2 pb-1" type="text" :loading="true"></v-skeleton-loader>
                    </span>
                </div>
            </div>

            <v-divider class="my-2" />

            <li class="nav-link"
                :key="accountCategory.type"
                v-for="accountCategory in AccountCategory.values(customAccountCategoryOrder)"
                v-show="!hideAccountCategoriesWithoutAccounts || (allCategorizedAccountsMap[accountCategory.type] && allCategorizedAccountsMap[accountCategory.type]!.accounts.length > 0)">
                <router-link class="d-flex align-center"
                             :class="{ 'disabled': loading }"
                             :to="`/account/list?categoryType=${accountCategory.type}`">
                    <ItemIcon icon-type="account" :icon-id="accountCategory.defaultAccountIconId" />
                    <div class="nav-item-title d-flex flex-column text-truncate">
                        <small class="text-truncate text-start smaller" v-if="!loading || allAccountCount > 0">{{ accountCategoryTotalBalance(accountCategory, false) }}</small>
                        <small class="text-truncate text-start smaller mb-1" v-else-if="loading && allAccountCount <= 0">
                            <v-skeleton-loader class="skeleton-no-margin"
                                               width="100px" height="16" type="text" :loading="true"></v-skeleton-loader>
                        </small>
                        <span class="text-body-medium text-truncate text-start">{{ tt(accountCategory.name) }}</span>
                    </div>
                </router-link>
            </li>
        </template>

        <template #content>
            <v-card min-height="780">
                <template #title>
                    <div class="title-and-toolbar d-flex align-center">
                        <span>{{ tt('Total liabilities') }}</span>
                        <v-spacer/>
                        <v-btn density="compact" color="default" variant="text" class="ms-2"
                               :aria-label="showAccountBalance ? tt('Hide Account Balance') : tt('Show Account Balance')"
                               :icon="true" :disabled="loading"
                               @click="showAccountBalance = !showAccountBalance">
                            <v-icon :icon="showAccountBalance ? mdiEyeOffOutline : mdiEyeOutline" size="20" />
                            <v-tooltip activator="parent">{{ showAccountBalance ? tt('Hide Account Balance') : tt('Show Account Balance') }}</v-tooltip>
                        </v-btn>
                        <v-btn density="compact" color="default" variant="text" class="ms-2"
                               :aria-label="tt('Refresh')" :icon="true" :loading="loading" @click="reload(true)">
                            <template #loader>
                                <v-progress-circular indeterminate size="20"/>
                            </template>
                            <v-icon :icon="mdiRefresh" size="24" />
                            <v-tooltip activator="parent">{{ tt('Refresh') }}</v-tooltip>
                        </v-btn>
                    </div>
                </template>

                <v-card-text class="liabilities-summary pt-0">
                    <div class="d-flex align-center flex-wrap">
                        <span class="liabilities-summary__label">{{ tt('Previous Unsettled Balance') }}</span>
                        <span class="liabilities-summary__amount ms-3">{{ hasPreviousCycleAmounts ? totalPreviousUnsettledBalance : totalLiabilities }}</span>
                        <template v-if="hasCurrentCycleAmounts ? totalCurrentUnsettledBalance : totalAvailableCredit">
                            <v-divider vertical class="mx-3 my-1" />
                            <span class="liabilities-summary__label">{{ tt('Current Unsettled Balance') }}</span>
                            <span class="liabilities-summary__amount ms-3">{{ hasCurrentCycleAmounts ? totalCurrentUnsettledBalance : totalAvailableCredit }}</span>
                        </template>
                    </div>
                </v-card-text>

                <v-divider />

                <v-card-text>
                    <div v-if="loading && !hasAnyLiability">
                        <v-skeleton-loader class="skeleton-no-margin" type="list-item" :loading="true"></v-skeleton-loader>
                    </div>

                    <div v-else-if="!hasAnyLiability">
                        <span class="text-body-medium">{{ tt('No available account') }}</span>
                    </div>

                    <section class="liability-section" v-for="section in liabilitySections" :key="section.category.type">
                        <header class="liability-section__header">
                            <ItemIcon icon-type="account" :icon-id="section.category.defaultAccountIconId" />
                            <span class="liability-section__title">{{ tt(section.category.name) }}</span>
                            <span class="liability-section__balance">{{ accountCategoryTotalBalance(section.category, false) }}</span>
                            <button type="button" class="liability-section__repayment"
                                    :class="`liability-section__repayment--${repaymentSummaryTone(section.repayment)}`"
                                    v-if="section.repayment.pendingCount || section.repayment.allClear"
                                    :aria-label="tt('pageSpecific.creditCardRepayment.prioritizeTip')"
                                    :aria-pressed="prioritizeRepayment"
                                    @click="prioritizeRepayment = !prioritizeRepayment">
                                <v-icon :icon="section.repayment.pendingCount ? mdiBellOutline : mdiCheckCircleOutline" size="14" class="me-1" />
                                <span>{{ repaymentSectionSummary(section.repayment) }}</span>
                                <v-tooltip activator="parent" location="bottom">{{ tt('pageSpecific.creditCardRepayment.prioritizeTip') }}</v-tooltip>
                            </button>
                        </header>

                        <div class="liability-accounts-grid">
                            <v-card border class="liability-account-card h-100 d-flex flex-column"
                                    :class="repaymentCardClasses(getRepaymentSummary(account, activeSubAccount[account.id]))"
                                    v-for="account in section.accounts" :key="account.id">
                                <template #title>
                                    <div class="d-flex align-center">
                                        <AccountIconBadge
                                            :icon-type="getAccountIconType(account.iconType)"
                                            :icon-id="account.icon"
                                            :color="account.color"
                                            :default-icon-id="accountDefaultIconId(account)"
                                            :hidden-status="account.hidden" />
                                        <span class="liability-account-card__name text-truncate ms-2">{{ account.name }}</span>
                                        <small class="liability-account-card__currency text-truncate ms-2">{{ accountCurrency(account) }}</small>
                                        <v-spacer />
                                        <CreditCardRepaymentBadge class="ms-2"
                                                                  :summary="getRepaymentSummary(account, activeSubAccount[account.id])"
                                                                  :source-name="getRepaymentSourceName(getRepaymentSummary(account, activeSubAccount[account.id]), account)" />
                                    </div>

                                    <div class="mt-4" v-if="account.type === AccountType.MultiSubAccounts.type">
                                        <ScrollableChipBar>
                                            <v-btn-toggle
                                                class="liability-account-card__subaccounts folio-chip-group"
                                                variant="outlined"
                                                color="primary"
                                                density="compact"
                                                mandatory="force"
                                                rounded="xl"
                                                :disabled="loading"
                                                v-model="activeSubAccount[account.id]"
                                            >
                                                <v-btn :value="''">
                                                    <span>{{ tt('All') }}</span>
                                                </v-btn>
                                                <template :key="subAccount.id" v-for="subAccount in account.subAccounts">
                                                    <v-btn :value="subAccount.id" v-if="showHidden || !subAccount.hidden">
                                                        <ItemIcon size="1.5rem" :icon-type="getAccountIconType(subAccount.iconType)" :icon-id="subAccount.icon"
                                                                  :color="subAccount.color" :hidden-status="subAccount.hidden" />
                                                        <span class="ms-2">{{ subAccount.name }}</span>
                                                        <span class="subaccount-alert-dot" v-if="needsRepaymentAttention(subAccount)">
                                                            <v-tooltip activator="parent" location="bottom">{{ getRepaymentLabel(getRepaymentSummary(subAccount)) }}</v-tooltip>
                                                        </span>
                                                    </v-btn>
                                                </template>
                                            </v-btn-toggle>
                                        </ScrollableChipBar>
                                    </div>
                                </template>

                                <v-divider />

                                <v-card-text class="liability-account-card__comment" v-if="account.getAccountOrSubAccountComment(activeSubAccount[account.id])">
                                    {{ account.getAccountOrSubAccountComment(activeSubAccount[account.id]) }}
                                </v-card-text>

                                <v-card-text class="mt-auto">
                                    <div class="liability-account-card__footer">
                                        <v-btn class="px-2" density="comfortable" color="default" variant="text"
                                               :prepend-icon="mdiListBoxOutline"
                                               :to="`/transaction/list?accountIds=${account.getAccountOrSubAccountId(activeSubAccount[account.id])}`">
                                            {{ tt('Transaction List') }}
                                        </v-btn>

                                        <div class="liability-account-card__balances">
                                            <div class="liability-account-card__balance-item">
                                                <span class="liability-account-card__balance-label">{{ account.category === AccountCategory.CreditCard.type ? tt('Previous Unsettled Balance') : tt('Outstanding Debt') }}</span>
                                                <span class="liability-account-card__balance-value">{{ account.category === AccountCategory.CreditCard.type ? previousUnsettledBalance(account, activeSubAccount[account.id], showAccountBalance) : accountBalance(account, activeSubAccount[account.id], showAccountBalance) }}</span>
                                            </div>
                                            <div class="liability-account-card__balance-item"
                                                 v-if="account.category === AccountCategory.CreditCard.type && currentUnsettledBalance(account, activeSubAccount[account.id], showAccountBalance)">
                                                <span class="liability-account-card__balance-label">{{ tt('Current Unsettled Balance') }}</span>
                                                <span class="liability-account-card__balance-value">{{ currentUnsettledBalance(account, activeSubAccount[account.id], showAccountBalance) }}</span>
                                            </div>
                                        </div>
                                    </div>
                                </v-card-text>
                            </v-card>
                        </div>
                    </section>
                </v-card-text>
            </v-card>
        </template>
    </main-page-layout>

    <snack-bar ref="snackbar" />
</template>

<script setup lang="ts">
import SnackBar from '@/components/desktop/SnackBar.vue';
import CreditCardRepaymentBadge from '@/components/desktop/CreditCardRepaymentBadge.vue';
import ScrollableChipBar from '@/components/desktop/ScrollableChipBar.vue';

import { computed, ref, useTemplateRef } from 'vue';

import { useI18n } from '@/locales/helpers.ts';
import { useAccountListPageBase } from '@/views/base/accounts/AccountListPageBase.ts';
import { useCreditCardRepaymentDisplayBase } from '@/views/base/accounts/CreditCardRepaymentDisplayBase.ts';

import { useSettingsStore } from '@/stores/setting.ts';
import { useAccountsStore } from '@/stores/account.ts';
import { useExchangeRatesStore } from '@/stores/exchangeRates.ts';
import { useCreditCardCycleStore } from '@/stores/credit_card_cycle.ts';

import { AccountCategory, AccountType } from '@/core/account.ts';
import type { Account } from '@/models/account.ts';
import type { BigDecimal } from '@/core/numeral.ts';

import { DISPLAY_HIDDEN_AMOUNT } from '@/consts/numeral.ts';
import { isDefined } from '@/lib/common.ts';
import { BIG_DECIMAL_ZERO } from '@/lib/numeral.ts';
import { getAccountIconType } from '@/lib/icon.ts';
import { CREDIT_CARD_REPAYMENT_LEVEL_PRIORITY, CreditCardRepaymentUiLevel, type CreditCardRepaymentStateSummary } from '@/lib/credit_card_repayment_display.ts';

import {
    mdiBellOutline,
    mdiCheckCircleOutline,
    mdiEyeOffOutline,
    mdiEyeOutline,
    mdiListBoxOutline,
    mdiRefresh
} from '@mdi/js';

type SnackBarType = InstanceType<typeof SnackBar>;

const { tt, getCurrencyName, joinMultiText, formatAmountToLocalizedNumeralsWithCurrency } = useI18n();
const settingsStore = useSettingsStore();
const accountsStore = useAccountsStore();
const exchangeRatesStore = useExchangeRatesStore();
const creditCardCycleStore = useCreditCardCycleStore();

const {
    loading,
    showHidden,
    showAccountBalance,
    customAccountCategoryOrder,
    allAccounts,
    allCategorizedAccountsMap,
    allAccountCount,
    defaultCurrency,
    netAssets,
    totalAssets,
    totalLiabilities,
    accountCategoryTotalBalance,
    accountBalance
} = useAccountListPageBase();

const hideAccountCategoriesWithoutAccounts = computed<boolean>(() => settingsStore.appSettings.hideCategoriesWithoutAccounts);

const { getRepaymentSummary, getRepaymentSourceName, getRepaymentLabel, getRepaymentTone, getPendingSummary, needsRepaymentAttention, formatRepaymentDate } = useCreditCardRepaymentDisplayBase();

const snackbar = useTemplateRef<SnackBarType>('snackbar');

const activeSubAccount = ref<Record<string, string>>({});

// Cards with a bill that needs attention are usually what the liabilities page is opened for, so
// the summary in the section header doubles as a switch that floats them to the front.
const prioritizeRepayment = ref<boolean>(false);

// All liability categories (credit card, debt account) in their configured display order
const liabilityCategories = computed<AccountCategory[]>(() =>
    AccountCategory.values().filter(category => category.isLiability)
);

const totalAvailableCredit = computed<string>(() => accountCategoryTotalBalance(AccountCategory.CreditCard, true));

const hasPreviousCycleAmounts = computed<boolean>(() => Object.keys(creditCardCycleStore.previousCycleAmounts).length > 0);
const hasCurrentCycleAmounts = computed<boolean>(() => Object.keys(creditCardCycleStore.currentCycleAmounts).length > 0);

function getCycleAmount(amounts: Record<string, BigDecimal>, account: Account, currentSubAccountId: string | undefined): { amount: BigDecimal; currency: string } | null {
    if (currentSubAccountId && account.subAccounts) {
        const subAccount = account.getSubAccount(currentSubAccountId);

        if (!subAccount) {
            return null;
        }

        const subAccountAmount = amounts[subAccount.id];

        if (!isDefined(subAccountAmount)) {
            return null;
        }

        return { amount: subAccountAmount, currency: subAccount.currency };
    }

    if (account.type === AccountType.MultiSubAccounts.type) {
        let total: BigDecimal = BIG_DECIMAL_ZERO;

        for (const subAccount of account.subAccounts || []) {
            const subAccountAmount = amounts[subAccount.id];

            if (!isDefined(subAccountAmount)) {
                continue;
            }

            const convertedAmount = exchangeRatesStore.getExchangedAmount(subAccountAmount, subAccount.currency, defaultCurrency.value);

            if (convertedAmount) {
                total = total.add(convertedAmount);
            }
        }

        return { amount: total, currency: defaultCurrency.value };
    }

    const accountAmount = amounts[account.id];

    if (!isDefined(accountAmount)) {
        return null;
    }

    return { amount: accountAmount, currency: account.currency };
}

function formatCycleAmount(amounts: Record<string, BigDecimal>, account: Account, currentSubAccountId: string | undefined, showBalance: boolean): string | null {
    const result = getCycleAmount(amounts, account, currentSubAccountId);

    if (!result) {
        return null;
    }

    if (!showBalance) {
        return formatAmountToLocalizedNumeralsWithCurrency(DISPLAY_HIDDEN_AMOUNT, result.currency);
    }

    return formatAmountToLocalizedNumeralsWithCurrency(result.amount, result.currency);
}

function totalCycleAmount(amounts: Record<string, BigDecimal>): string {
    if (!showAccountBalance.value) {
        return formatAmountToLocalizedNumeralsWithCurrency(DISPLAY_HIDDEN_AMOUNT, defaultCurrency.value);
    }

    let total: BigDecimal = BIG_DECIMAL_ZERO;

    for (const account of allAccounts.value) {
        if (account.category !== AccountCategory.CreditCard.type) {
            continue;
        }

        const result = getCycleAmount(amounts, account, undefined);

        if (!result) {
            continue;
        }

        if (result.currency === defaultCurrency.value) {
            total = total.add(result.amount);
        } else {
            const convertedAmount = exchangeRatesStore.getExchangedAmount(result.amount, result.currency, defaultCurrency.value);

            if (convertedAmount) {
                total = total.add(convertedAmount);
            }
        }
    }

    return formatAmountToLocalizedNumeralsWithCurrency(total, defaultCurrency.value);
}

const totalPreviousUnsettledBalance = computed<string>(() => totalCycleAmount(creditCardCycleStore.previousCycleAmounts));
const totalCurrentUnsettledBalance = computed<string>(() => totalCycleAmount(creditCardCycleStore.currentCycleAmounts));

function previousUnsettledBalance(account: Account, currentSubAccountId: string | undefined, showBalance: boolean): string | null {
    const amount = formatCycleAmount(creditCardCycleStore.previousCycleAmounts, account, currentSubAccountId, showBalance);

    return amount !== null ? amount : accountBalance(account, currentSubAccountId, showBalance);
}

function currentUnsettledBalance(account: Account, currentSubAccountId: string | undefined, showBalance: boolean): string | null {
    return formatCycleAmount(creditCardCycleStore.currentCycleAmounts, account, currentSubAccountId, showBalance);
}

interface SectionRepaymentSummary {
    pendingCount: number;
    nearest: CreditCardRepaymentStateSummary | null;
    // Every card of the section has been settled, which deserves a quiet confirmation instead of
    // no feedback at all
    allClear: boolean;
}

interface LiabilitySection {
    category: AccountCategory;
    accounts: Account[];
    repayment: SectionRepaymentSummary;
}

const liabilitySections = computed<LiabilitySection[]>(() => {
    const sections: LiabilitySection[] = [];

    for (const category of liabilityCategories.value) {
        let accounts = visibleAccountsOfCategory(category);

        if (!accounts.length) {
            continue;
        }

        let repayment: SectionRepaymentSummary = { pendingCount: 0, nearest: null, allClear: false };

        if (category.type === AccountCategory.CreditCard.type) {
            repayment = sectionRepaymentSummary(accounts);

            if (prioritizeRepayment.value) {
                accounts = sortAccountsByRepaymentUrgency(accounts);
            }
        }

        sections.push({ category, accounts, repayment });
    }

    return sections;
});

function sectionRepaymentSummary(accounts: Account[]): SectionRepaymentSummary {
    const { pendingCount, nearest } = getPendingSummary(accounts);
    const hasSettledCard = accounts.some(account => {
        const summary = getRepaymentSummary(account, activeSubAccount.value[account.id]);

        return !!summary && (summary.state.level === CreditCardRepaymentUiLevel.Paid || summary.state.level === CreditCardRepaymentUiLevel.NoBill);
    });

    return { pendingCount, nearest, allClear: !pendingCount && hasSettledCard };
}

// Rank by the most urgent physical card of each account, never by the one the user happens to
// have selected: switching the sub-account tab changes what the badge says, but it must not move
// the whole card out from under them.
function sortAccountsByRepaymentUrgency(accounts: Account[]): Account[] {
    return [...accounts].sort((left, right) => {
        const leftSummary = getRepaymentSummary(left);
        const rightSummary = getRepaymentSummary(right);
        const leftPriority = leftSummary ? CREDIT_CARD_REPAYMENT_LEVEL_PRIORITY[leftSummary.state.level] : -1;
        const rightPriority = rightSummary ? CREDIT_CARD_REPAYMENT_LEVEL_PRIORITY[rightSummary.state.level] : -1;

        if (leftPriority !== rightPriority) {
            return rightPriority - leftPriority;
        }

        return (leftSummary?.state.daysLeft ?? 0) - (rightSummary?.state.daysLeft ?? 0);
    });
}

function repaymentSectionSummary(summary: SectionRepaymentSummary): string {
    if (summary.pendingCount) {
        const nearest = summary.nearest;
        const parts = [tt('pageSpecific.creditCardRepayment.pendingCards', { count: summary.pendingCount })];

        if (nearest) {
            parts.push(nearest.state.level === CreditCardRepaymentUiLevel.Overdue
                ? tt('pageSpecific.creditCardRepayment.nearestOverdue', { days: Math.abs(nearest.state.daysLeft) })
                : tt('pageSpecific.creditCardRepayment.nearestDeadline', { date: formatRepaymentDate(nearest.state.scheduledDate) }));
        }

        return parts.join(' · ');
    }

    return tt('pageSpecific.creditCardRepayment.allClear');
}

function repaymentSummaryTone(summary: SectionRepaymentSummary): string {
    return summary.nearest ? getRepaymentTone(summary.nearest.state.level) : 'success';
}

// A card only gets an outline when it actually needs attention, so that the grid stays quiet.
// The outline tone follows the badge tone: red for a bill due today or already overdue.
function repaymentCardClasses(summary: CreditCardRepaymentStateSummary | null): Record<string, boolean> {
    const level = summary?.state.level;

    return {
        'liability-account-card--overdue': level === CreditCardRepaymentUiLevel.Overdue || level === CreditCardRepaymentUiLevel.DueToday,
        'liability-account-card--urgent': level === CreditCardRepaymentUiLevel.Urgent
    };
}

const hasAnyLiability = computed<boolean>(() => liabilitySections.value.length > 0);

function accountsOfCategory(category: AccountCategory): Account[] {
    const categorizedAccounts = allCategorizedAccountsMap.value[category.type];

    if (!categorizedAccounts || !categorizedAccounts.accounts) {
        return [];
    }

    return categorizedAccounts.accounts;
}

function visibleAccountsOfCategory(category: AccountCategory): Account[] {
    return accountsOfCategory(category).filter(account => showHidden.value || !account.hidden);
}

function accountCurrency(account: Account): string | null {
    if (account.type === AccountType.SingleAccount.type) {
        return getCurrencyName(account.currency);
    } else if (account.type === AccountType.MultiSubAccounts.type) {
        const subAccountCurrencies = account.getSubAccountCurrencies(showHidden.value, activeSubAccount.value[account.id])
            .map(currencyCode => getCurrencyName(currencyCode));
        return joinMultiText(subAccountCurrencies);
    } else {
        return null;
    }
}

function accountDefaultIconId(account: Account): string | undefined {
    return AccountCategory.valueOf(account.category)?.defaultAccountIconId;
}

function reload(force: boolean): void {
    loading.value = true;

    accountsStore.loadAllAccounts({
        force: force
    }).then(() => creditCardCycleStore.loadCreditCardCycleAmounts(force)).then(() => {
        loading.value = false;

        if (allAccounts.value) {
            for (const account of allAccounts.value) {
                if (account.type === AccountType.MultiSubAccounts.type && !activeSubAccount.value[account.id]) {
                    activeSubAccount.value[account.id] = '';
                }
            }
        }

        if (force) {
            snackbar.value?.showMessage('Account list has been updated');
        }
    }).catch(error => {
        loading.value = false;

        if (error && !error.processed) {
            snackbar.value?.showError(error);
        }
    });
}

reload(false);
</script>

<style>
.liabilities-summary {
    line-height: 2rem;
    min-height: 52px;
    display: flex;
    align-items: flex-end;
}

.liabilities-summary__label {
    font-size: 1rem;
    line-height: 1.75rem;
}

.liabilities-summary__amount {
    font-size: 1.5rem;
    color: rgba(var(--v-theme-on-background), var(--v-high-emphasis-opacity));
    overflow: hidden;
    text-overflow: ellipsis;
}

.liability-section {
    margin-bottom: 28px;
}

.liability-section:last-child {
    margin-bottom: 0;
}

.liability-section__header {
    display: flex;
    align-items: center;
    gap: 10px;
    padding-bottom: 12px;
    margin-bottom: 16px;
    border-bottom: 1px solid rgba(var(--ebk-border), 0.12);
}

.liability-section__title {
    font-size: 1.05rem;
    font-weight: 600;
    color: rgba(var(--v-theme-on-background), var(--v-high-emphasis-opacity));
}

.liability-section__balance {
    margin-inline-start: auto;
    font-size: 1rem;
    font-weight: 600;
    color: rgba(var(--v-theme-on-background), var(--v-medium-emphasis-opacity));
}

.liability-section__repayment {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 4px 10px;
    border: none;
    border-radius: 999px;
    font-size: 0.8rem;
    font-weight: 500;
    line-height: 1.25rem;
    cursor: pointer;
    background-color: rgba(var(--v-theme-on-surface), 0.08);
    color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.liability-section__repayment--success {
    background-color: rgba(var(--v-theme-success), 0.14);
    color: rgb(var(--v-theme-success-darken-1));
}

.liability-section__repayment--warning {
    background-color: rgba(var(--v-theme-warning), 0.16);
    color: rgb(var(--v-theme-warning-darken-1));
}

.liability-section__repayment--error {
    background-color: rgba(var(--v-theme-error), 0.16);
    color: rgb(var(--v-theme-error-darken-1));
}

.liability-accounts-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr));
    gap: 16px;
    align-items: stretch;
}

.liability-account-card {
    > .v-card-item {
        padding-top: 0.875rem;
        padding-bottom: 0.875rem;
    }
}

/* A card that needs action is outlined, so the urgent ones can be found without reading badges */
.liability-account-card--urgent {
    border-color: rgba(var(--v-theme-warning), 0.55);
}

.liability-account-card--overdue {
    border-color: rgba(var(--v-theme-error), 0.6);
}

.liability-account-card__name {
    color: rgba(var(--v-theme-on-background), var(--v-high-emphasis-opacity));
    flex: 0 1 auto;
    min-width: 0;
}

.liability-account-card__currency {
    font-size: 0.8rem;
    color: rgba(var(--v-theme-on-background), var(--v-medium-emphasis-opacity));
    flex: 0 1 auto;
    min-width: 0;
}

.liability-account-card__subaccounts.v-btn-toggle {
    display: inline-flex;
    flex: 0 0 auto;
    flex-wrap: nowrap;
    height: auto !important;
    max-width: none;
    padding: 0;
    border: none;
    border-radius: 0;
    overflow: visible;
}

.liability-account-card__subaccounts.v-btn-toggle > .v-btn {
    flex: 0 0 auto;
    border: thin solid rgba(var(--v-border-color), var(--v-border-opacity)) !important;
    border-radius: 999px !important;
}

.liability-account-card__subaccounts.v-btn-toggle > .v-btn + .v-btn {
    margin-inline-start: 6px;
}

.liability-account-card__subaccounts.v-btn-toggle > .v-btn.v-btn--active {
    border-color: rgb(var(--v-theme-primary)) !important;
}

/* Marks a physical card that needs attention even while another tab is selected, so the account
   card can keep its position without hiding which sibling is urgent */
.subaccount-alert-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex: 0 0 auto;
    margin-inline-start: 6px;
    background-color: rgb(var(--v-theme-error));
}

.liability-account-card__footer {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
}

.liability-account-card__balances {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
    margin-inline-start: auto;
}

.liability-account-card__balance-item {
    display: flex;
    align-items: baseline;
    gap: 12px;
}

.liability-account-card__balance-label {
    font-size: 0.8rem;
    white-space: nowrap;
    color: rgba(var(--v-theme-on-background), var(--v-medium-emphasis-opacity));
}

.liability-account-card__balance-value {
    font-size: 1.25rem;
    white-space: nowrap;
    color: rgba(var(--v-theme-on-background), var(--v-high-emphasis-opacity));
}

@media (max-width: 600px) {
    .liability-account-card__footer {
        flex-direction: column;
        align-items: stretch;
    }

    .liability-account-card__balances {
        align-items: flex-start;
        margin-inline-start: 0;
    }
}
</style>
