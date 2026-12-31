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
                <a class="d-flex align-center cursor-pointer"
                   :class="{ 'router-link-active router-link-exact-active': activeAccountCategoryType === accountCategory.type, 'disabled': loading }"
                   @click="activeAccountCategoryType = accountCategory.type">
                    <ItemIcon icon-type="account" :icon-id="accountCategory.defaultAccountIconId" />
                    <div class="nav-item-title d-flex flex-column text-truncate">
                        <small class="text-truncate text-start smaller" v-if="!loading || allAccountCount > 0">{{ accountCategoryTotalBalance(accountCategory, false) }}</small>
                        <small class="text-truncate text-start smaller mb-1" v-else-if="loading && allAccountCount <= 0">
                            <v-skeleton-loader class="skeleton-no-margin"
                                               width="100px" height="16" type="text" :loading="true"></v-skeleton-loader>
                        </small>
                        <span class="text-body-medium text-truncate text-start">{{ tt(accountCategory.name) }}</span>
                    </div>
                </a>
            </li>
        </template>

        <template #content>
            <v-window class="d-flex flex-grow-1 disable-tab-transition w-100-window-container" v-model="activeTab">
                <v-window-item value="accountPage">
                    <v-card min-height="780">
                        <template #title>
                            <div class="title-and-toolbar d-flex align-center">
                                <span>{{ tt('Account List') }}</span>
                                <v-btn class="ms-3" color="default" variant="outlined"
                                       :disabled="loading" @click="add">{{ tt('Add') }}</v-btn>
                                <v-btn class="ms-3" color="primary" variant="tonal"
                                       :disabled="loading" @click="saveSortResult"
                                       v-if="displayOrderModified">{{ tt('Save Display Order') }}</v-btn>
                                <v-btn density="compact" color="default" variant="text" class="ms-2"
                                       :aria-label="tt('Refresh')" :icon="true" :loading="loading" @click="reload(true)">
                                    <template #loader>
                                        <v-progress-circular indeterminate size="20"/>
                                    </template>
                                    <v-icon :icon="mdiRefresh" size="24" />
                                    <v-tooltip activator="parent">{{ tt('Refresh') }}</v-tooltip>
                                </v-btn>
                                <v-spacer/>
                                <v-btn density="comfortable" color="default" variant="text" class="ms-2"
                                       :aria-label="tt('More')" :disabled="loading" :icon="true">
                                    <v-icon :icon="mdiDotsVertical" />
                                    <v-menu activator="parent">
                                        <v-list>
                                            <v-list-item :prepend-icon="mdiEyeOutline"
                                                         :title="tt('Show Hidden Accounts')"
                                                         v-if="!showHidden" @click="showHidden = true"></v-list-item>
                                            <v-list-item :prepend-icon="mdiEyeOffOutline"
                                                         :title="tt('Hide Hidden Accounts')"
                                                         v-if="showHidden" @click="showHidden = false"></v-list-item>
                                            <v-divider class="my-2" v-if="hasAnyVisibleAccount"/>
                                            <v-list-item :prepend-icon="mdiCalculatorVariantOutline"
                                                         :title="tt('Set Accounts Included in Total')"
                                                         v-if="hasAnyVisibleAccount" @click="showAccountsIncludedInTotalDialog = true"></v-list-item>
                                        </v-list>
                                    </v-menu>
                                </v-btn>
                            </div>
                        </template>

                        <v-card-text class="accounts-overview-title text-truncate pt-0">
                            <div class="d-flex align-center">
                                <span class="accounts-overview-subtitle">{{ activeAccountCategory?.isLiability ? tt('Outstanding Balance') : tt('Balance') }}</span>
                                <v-skeleton-loader class="skeleton-no-margin ms-3" width="120px" type="text" :loading="true" v-if="loading && activeAccountCategory && !hasAccount(activeAccountCategory)"></v-skeleton-loader>
                                <template v-else-if="!loading || !activeAccountCategory || hasAccount(activeAccountCategory)">
                                    <span class="accounts-overview-amount ms-3">{{ activeAccountCategoryTotalBalance }}</span>
                                    <template v-if="activeAccountCategory?.type === AccountCategory.CreditCard.type && activeCreditCardTotalAvailabeCredit">
                                        <v-divider vertical class="mx-3 my-1" />
                                        <span class="accounts-overview-subtitle">{{ tt('Available Credit') }}</span>
                                        <span class="accounts-overview-amount ms-3">{{ activeCreditCardTotalAvailabeCredit }}</span>
                                    </template>
                                </template>
                                <v-btn class="ms-2" density="compact" color="default" variant="text"
                                       :aria-label="showAccountBalance ? tt('Hide Account Balance') : tt('Show Account Balance')"
                                       :icon="true" :disabled="loading"
                                       @click="showAccountBalance = !showAccountBalance">
                                    <v-icon :icon="showAccountBalance ? mdiEyeOffOutline : mdiEyeOutline" size="20" />
                                    <v-tooltip activator="parent">{{ showAccountBalance ? tt('Hide Account Balance') : tt('Show Account Balance') }}</v-tooltip>
                                </v-btn>
                            </div>
                        </v-card-text>

                        <v-row class="ps-4 pe-4" v-if="loading && activeAccountCategory && !hasAccount(activeAccountCategory)">
                            <v-col cols="12">
                                <v-card border class="card-title-with-bg account-card mb-4 h-auto">
                                    <template #title>
                                        <div class="account-title d-flex align-center">
                                            <span class="account-icon-badge account-icon-badge--placeholder"></span>
                                            <span class="account-name text-truncate ms-2">
                                                <v-skeleton-loader class="skeleton-no-margin my-1"
                                                                   width="120px" type="text" :loading="true"></v-skeleton-loader>
                                            </span>
                                            <v-spacer/>
                                            <span class="align-self-center">
                                                <v-icon class="disabled" :icon="mdiDrag"/>
                                            </span>
                                        </div>
                                    </template>
                                    <v-divider/>
                                    <v-card-text>
                                        <div class="d-flex account-toolbar align-center">
                                            <v-btn class="px-2" density="comfortable" color="default" variant="text"
                                                   :disabled="true" :prepend-icon="mdiListBoxOutline">
                                                {{ tt('Transaction List') }}
                                            </v-btn>
                                            <v-spacer/>
                                            <span class="account-balance ms-2">
                                                <v-skeleton-loader class="skeleton-no-margin"
                                                                   width="100px" type="text" :loading="true"></v-skeleton-loader>
                                            </span>
                                        </div>
                                    </v-card-text>
                                </v-card>
                            </v-col>
                        </v-row>

                        <v-row class="ps-4 pe-2 pe-md-4" v-if="!loading && activeAccountCategory && !hasAccount(activeAccountCategory)">
                            <v-col cols="12">
                                <span class="text-body-medium">{{ tt('No available account') }}</span>
                            </v-col>
                        </v-row>

                        <v-row class="ps-4 pe-4">
                            <v-col cols="12">
                                <draggable-list
                                    class="list-group"
                                    item-key="id"
                                    handle=".drag-handle"
                                    ghost-class="dragging-item"
                                    :disabled="activeAccountCategoryVisibleAccountCount <= 1"
                                    :list="allCategorizedAccountsMap[activeAccountCategory.type]!.accounts"
                                    v-if="activeAccountCategory && allCategorizedAccountsMap[activeAccountCategory.type] && allCategorizedAccountsMap[activeAccountCategory.type]!.accounts && allCategorizedAccountsMap[activeAccountCategory.type]!.accounts.length"
                                    @change="onMove"
                                >
                                    <template #item="{ element }">
                                        <div class="list-group-item">
                                            <v-card border class="card-title-with-bg account-card mb-4 h-auto"
                                                    :class="repaymentCardClasses(getRepaymentSummary(element, activeSubAccount[element.id]))"
                                                    v-if="showHidden || !element.hidden">
                                                <template #title>
                                                    <div class="account-title d-flex align-center">
                                                        <AccountIconBadge :icon-type="getAccountIconType(element.iconType)" :icon-id="element.icon"
                                                                          :color="element.color" :default-icon-id="accountDefaultIconId(element)"
                                                                          :hidden-status="element.hidden" />
                                                        <span class="account-name text-truncate ms-2">{{ element.name }}</span>
                                                        <small class="account-currency text-truncate ms-2">
                                                            {{ accountCurrency(element) }}
                                                        </small>
                                                        <v-spacer/>
                                                        <CreditCardRepaymentBadge class="ms-2"
                                                                                  :summary="getRepaymentSummary(element, activeSubAccount[element.id])"
                                                                                  :source-name="getRepaymentSourceName(getRepaymentSummary(element, activeSubAccount[element.id]), element)" />
                                                        <span class="align-self-center">
                                                            <v-icon :class="!loading && activeAccountCategoryVisibleAccountCount > 1 ? 'drag-handle' : 'disabled'"
                                                                    :aria-label="tt('Drag to Reorder')" :icon="mdiDrag"/>
                                                            <v-tooltip activator="parent" v-if="!loading && activeAccountCategoryVisibleAccountCount > 1">{{ tt('Drag to Reorder') }}</v-tooltip>
                                                        </span>
                                                    </div>

                                                    <div class="mt-4" v-if="element.type === AccountType.MultiSubAccounts.type">
                                                        <v-btn-toggle
                                                            class="account-subaccounts folio-chip-group"
                                                            variant="outlined"
                                                            color="primary"
                                                            density="compact"
                                                            mandatory="force"
                                                            rounded="xl"
                                                            :disabled="loading"
                                                            v-model="activeSubAccount[element.id]"
                                                        >
                                                            <v-btn :value="''">
                                                                <span>{{ tt('All') }}</span>
                                                            </v-btn>
                                                            <template :key="subAccount.id" v-for="subAccount in element.subAccounts">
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
                                                    </div>
                                                </template>

                                                <v-divider/>

                                                <v-card-text v-if="element.getAccountOrSubAccountComment(activeSubAccount[element.id])">
                                                    {{ element.getAccountOrSubAccountComment(activeSubAccount[element.id]) }}
                                                </v-card-text>

                                                <v-card-text>
                                                    <div class="d-flex account-toolbar align-center">
                                                        <v-btn class="px-2" density="comfortable" color="default" variant="text"
                                                               :disabled="loading" :prepend-icon="mdiListBoxOutline"
                                                               :to="`/transaction/list?accountIds=${element.getAccountOrSubAccountId(activeSubAccount[element.id])}`">
                                                            {{ tt('Transaction List') }}
                                                        </v-btn>
                                                        <v-btn class="ms-1" density="comfortable" color="default" variant="text"
                                                               :disabled="loading" :prepend-icon="mdiInvoiceListOutline"
                                                               @click="showReconciliationStatementDialog(element.getAccountOrSubAccount(activeSubAccount[element.id]))"
                                                               v-if="element.type === AccountType.SingleAccount.type || element.getSubAccount(activeSubAccount[element.id])">
                                                            {{ tt('Reconciliation Statement') }}
                                                            <v-menu activator="parent" :open-on-hover="true">
                                                                <v-list>
                                                                    <template :key="dateRange.type"
                                                                              v-for="dateRange in accountReconciliationStatementDateRanges(element.getAccountOrSubAccount(activeSubAccount[element.id]))">
                                                                        <v-list-item class="text-body-medium" density="compact"
                                                                                     :value="dateRange.type">
                                                                            <v-list-item-title class="cursor-pointer"
                                                                                               @click="showReconciliationStatementDialog(element.getAccountOrSubAccount(activeSubAccount[element.id]), dateRange.type)">
                                                                                <div class="d-flex align-center">
                                                                                    <span class="text-body-medium ms-3">{{ dateRange.displayName }}</span>
                                                                                </div>
                                                                            </v-list-item-title>
                                                                        </v-list-item>
                                                                    </template>
                                                                </v-list>
                                                            </v-menu>
                                                        </v-btn>
                                                        <v-btn class="ms-1" density="comfortable" color="default" variant="text"
                                                               :disabled="loading"
                                                               :prepend-icon="isCreditCardRepaymentManuallyPaid(element.getAccountOrSubAccount(activeSubAccount[element.id])) ? mdiUndo : mdiCheckCircleOutline"
                                                               v-if="canMarkCreditCardRepayment(element.getAccountOrSubAccount(activeSubAccount[element.id])) && !getCreditCardRepaymentStatus(element.getAccountOrSubAccount(activeSubAccount[element.id]))?.paid || isCreditCardRepaymentManuallyPaid(element.getAccountOrSubAccount(activeSubAccount[element.id]))"
                                                               @click="toggleCreditCardRepayment(element.getAccountOrSubAccount(activeSubAccount[element.id]))">
                                                            {{ isCreditCardRepaymentManuallyPaid(element.getAccountOrSubAccount(activeSubAccount[element.id])) ? tt('Undo') : tt('pageSpecific.accountListPage.markAsRepaid') }}
                                                        </v-btn>
                                                        <v-btn class="ms-1" density="comfortable" color="default" variant="text"
                                                               :class="{ 'd-none': loading, 'hover-display': !loading }"
                                                               :disabled="loading"
                                                               :prepend-icon="element.isAccountOrSubAccountHidden(activeSubAccount[element.id]) ? mdiEyeOutline : mdiEyeOffOutline"
                                                               v-if="!activeSubAccount[element.id] || element.getSubAccount(activeSubAccount[element.id])"
                                                               @click="hide(element, element.getAccountOrSubAccount(activeSubAccount[element.id]), !element.isAccountOrSubAccountHidden(activeSubAccount[element.id]))">
                                                            {{ element.isAccountOrSubAccountHidden(activeSubAccount[element.id]) ? tt('Show') : tt('Hide') }}
                                                        </v-btn>
                                                        <v-btn class="ms-1" density="comfortable" color="default" variant="text"
                                                               :class="{ 'd-none': loading, 'hover-display': !loading }"
                                                               :disabled="loading" :prepend-icon="mdiPencilOutline"
                                                               v-if="!activeSubAccount[element.id] || element.getSubAccount(activeSubAccount[element.id])"
                                                               @click="edit(element)">
                                                            {{ tt('Edit') }}
                                                        </v-btn>
                                                        <v-btn class="ms-1" density="comfortable" color="default" variant="text"
                                                               :class="{ 'd-none': loading, 'hover-display': !loading }"
                                                               :disabled="loading" :prepend-icon="mdiDotsHorizontalCircleOutline"
                                                               v-if="isSingleAccountOrSubAccountSelected(element) || canSplitGroup(element)">
                                                            {{ tt('More') }}
                                                            <v-menu activator="parent" :open-on-hover="true">
                                                                <v-list>
                                                                    <v-list-item class="text-body-medium" density="compact"
                                                                                 :title="tt('Mark as Reconciled')"
                                                                                 :prepend-icon="mdiReceiptTextCheckOutline"
                                                                                 @click="updateLastReconciledTime(element.getAccountOrSubAccount(activeSubAccount[element.id]))"
                                                                                 v-if="useLastReconciledTime && isSingleAccountOrSubAccountSelected(element)"></v-list-item>
                                                                    <v-divider class="my-2" v-if="useLastReconciledTime && isSingleAccountOrSubAccountSelected(element)" />
                                                                    <v-list-item class="text-body-medium" density="compact"
                                                                                 :title="tt('Move All Transactions')"
                                                                                 :prepend-icon="mdiSwapHorizontal"
                                                                                 @click="moveAllTransactions(element.getAccountOrSubAccount(activeSubAccount[element.id]))"
                                                                                 v-if="isSingleAccountOrSubAccountSelected(element)"></v-list-item>
                                                                    <v-list-item class="text-body-medium" density="compact"
                                                                                 :title="tt('Clear All Transactions')"
                                                                                 :prepend-icon="mdiDeleteSweepOutline"
                                                                                 @click="clearAllTransactions(element.getAccountOrSubAccount(activeSubAccount[element.id]))"
                                                                                 v-if="isSingleAccountOrSubAccountSelected(element)"></v-list-item>
                                                                    <v-divider class="my-2" v-if="(element.type === AccountType.SingleAccount.type && element.category !== AccountCategory.CreditCard.type) || canSplitGroup(element)" />
                                                                    <v-list-item class="text-body-medium" density="compact"
                                                                                 :title="tt('Convert to Group')"
                                                                                 :prepend-icon="mdiFolderPlusOutline"
                                                                                 @click="reshapeAccount(element, 'group')"
                                                                                 v-if="element.type === AccountType.SingleAccount.type && element.category !== AccountCategory.CreditCard.type"></v-list-item>
                                                                    <v-list-item class="text-body-medium" density="compact"
                                                                                 :title="tt('Split Group')"
                                                                                 :prepend-icon="mdiCallSplit"
                                                                                 @click="reshapeAccount(element, 'split')"
                                                                                 v-if="canSplitGroup(element)"></v-list-item>
                                                                </v-list>
                                                            </v-menu>
                                                        </v-btn>
                                                        <v-btn class="ms-1" density="comfortable" color="default" variant="text"
                                                               :class="{ 'd-none': loading, 'hover-display': !loading }"
                                                               :disabled="loading" :prepend-icon="mdiDeleteOutline"
                                                               v-if="!activeSubAccount[element.id] || element.getSubAccount(activeSubAccount[element.id])"
                                                               @click="remove(element)">
                                                            {{ tt('Delete') }}
                                                        </v-btn>
                                                        <v-spacer/>
                                                        <div class="d-flex align-center ms-2" v-if="element.category === AccountCategory.CreditCard.type">
                                                            <div class="d-flex align-center">
                                                                <span class="text-medium-emphasis me-3 pt-h1">{{ tt('pageSpecific.accountListPage.outstandingBalance') }}</span>
                                                                <span class="account-balance">{{ accountBalance(element, activeSubAccount[element.id], showAccountBalance) }}</span>
                                                            </div>
                                                            <template v-if="canShowAvailableCredit(element) && accountOrSubAccountAvailableCredit(element, activeSubAccount[element.id], showAccountBalance)">
                                                                <v-divider vertical class="mx-3 my-1"/>
                                                                <div class="d-flex align-center">
                                                                    <span class="text-medium-emphasis me-3 pt-h1">{{ tt('pageSpecific.accountListPage.availableBalance') }}</span>
                                                                    <span class="account-balance">{{ accountOrSubAccountAvailableCredit(element, activeSubAccount[element.id], showAccountBalance) }}</span>
                                                                </div>
                                                            </template>
                                                        </div>
                                                        <span class="account-balance ms-2" v-else-if="element.category !== AccountCategory.CreditCard.type">{{ accountBalance(element, activeSubAccount[element.id], showAccountBalance) }}</span>
                                                    </div>
                                                </v-card-text>
                                            </v-card>
                                        </div>
                                    </template>
                                </draggable-list>
                            </v-col>
                        </v-row>
                    </v-card>
                </v-window-item>
            </v-window>
        </template>
    </main-page-layout>

    <account-filter-settings-dialog type="accountListTotalAmount"
                                    v-model:show="showAccountsIncludedInTotalDialog"
                                    @settings:change="showAccountsIncludedInTotalDialog = false" />

    <edit-dialog ref="editDialog" />
    <reconciliation-statement-dialog ref="reconciliationStatementDialog"
                                     @error="onShowDateRangeError" />
    <move-all-transactions-dialog ref="moveAllTransactionsDialog" />
    <clear-all-transactions-dialog ref="clearAllTransactionsDialog" />
    <reshape-accounts-dialog ref="reshapeAccountsDialog" />

    <date-range-selection-dialog :title="tt('Custom Date Range')"
                                 v-model:show="showCustomDateRangeDialog"
                                 @dateRange:change="onCustomDateRangeChanged"
                                 @error="onShowDateRangeError" />

    <confirm-dialog ref="confirmDialog"/>
    <snack-bar ref="snackbar" />
</template>

<script setup lang="ts">
import ConfirmDialog from '@/components/desktop/ConfirmDialog.vue';
import SnackBar from '@/components/desktop/SnackBar.vue';
import CreditCardRepaymentBadge from '@/components/desktop/CreditCardRepaymentBadge.vue';
import EditDialog from './list/dialogs/EditDialog.vue';
import ReconciliationStatementDialog from './list/dialogs/ReconciliationStatementDialog.vue';
import MoveAllTransactionsDialog from '@/views/desktop/accounts/list/dialogs/MoveAllTransactionsDialog.vue';
import ClearAllTransactionsDialog from '@/views/desktop/accounts/list/dialogs/ClearAllTransactionsDialog.vue';
import ReshapeAccountsDialog from '@/views/desktop/accounts/list/dialogs/ReshapeAccountsDialog.vue';
import AccountFilterSettingsDialog from '@/views/desktop/common/dialogs/AccountFilterSettingsDialog.vue';

import { ref, computed, useTemplateRef, watch } from 'vue';
import { useDisplay } from 'vuetify';

import { useI18n } from '@/locales/helpers.ts';
import { useAccountListPageBase } from '@/views/base/accounts/AccountListPageBase.ts';
import { useCreditCardRepaymentDisplayBase } from '@/views/base/accounts/CreditCardRepaymentDisplayBase.ts';

import { useSettingsStore } from '@/stores/setting.ts';
import { useUserStore } from '@/stores/user.ts';
import { useAccountsStore } from '@/stores/account.ts';
import { useCreditCardCycleStore } from '@/stores/credit_card_cycle.ts';

import { DateRange, DateRangeScene, type LocalizedDateRange, type TimeRangeAndDateType } from '@/core/datetime.ts';
import { AccountType, AccountCategory } from '@/core/account.ts';
import { DEFAULT_RECONCILIATION_STATEMENT_DATE_RANGE_IN_DESKTOP } from '@/core/statistics.ts';
import type { Account } from '@/models/account.ts';
import { CreditCardRepaymentStatusSource, type CreditCardRepaymentStatusResponse } from '@/models/credit_card_repayment_status.ts';

import { isNumber } from '@/lib/common.ts';
import {
    getCurrentUnixTime,
    getDateRangeByDateType,
    getDateRangeByBillingCycleDateType,
    getDateRangeByLastReconciledTimeRangeDateType
} from '@/lib/datetime.ts';
import { getAccountIconType } from '@/lib/icon.ts';
import { CreditCardRepaymentUiLevel, type CreditCardRepaymentStateSummary } from '@/lib/credit_card_repayment_display.ts';

import {
    mdiEyeOutline,
    mdiEyeOffOutline,
    mdiCalculatorVariantOutline,
    mdiRefresh,
    mdiPencilOutline,
    mdiDotsHorizontalCircleOutline,
    mdiReceiptTextCheckOutline,
    mdiSwapHorizontal,
    mdiDeleteSweepOutline,
    mdiDeleteOutline,
    mdiListBoxOutline,
    mdiInvoiceListOutline,
    mdiDrag,
    mdiDotsVertical,
    mdiFolderPlusOutline,
    mdiCallSplit,
    mdiCheckCircleOutline,
    mdiUndo
} from '@mdi/js';

type ConfirmDialogType = InstanceType<typeof ConfirmDialog>;
type SnackBarType = InstanceType<typeof SnackBar>;
type EditDialogType = InstanceType<typeof EditDialog>;
type ReconciliationStatementDialogType = InstanceType<typeof ReconciliationStatementDialog>;
type MoveAllTransactionsDialogType = InstanceType<typeof MoveAllTransactionsDialog>;
type ClearAllTransactionsDialogType = InstanceType<typeof ClearAllTransactionsDialog>;
type ReshapeAccountsDialogType = InstanceType<typeof ReshapeAccountsDialog>;

const props = defineProps<{
    initCategoryType?: string;
}>();

const { lgAndUp } = useDisplay();

const { tt, getAllDateRanges, getCurrencyName, joinMultiText } = useI18n();

const {
    loading,
    showHidden,
    displayOrderModified,
    showAccountBalance,
    customAccountCategoryOrder,
    defaultAccountCategory,
    firstDayOfWeek,
    fiscalYearStart,
    useLastReconciledTime,
    allAccounts,
    allCategorizedAccountsMap,
    allAccountCount,
    netAssets,
    totalAssets,
    totalLiabilities,
    canShowAvailableCredit,
    accountCategoryTotalBalance,
    accountBalance,
    accountOrSubAccountAvailableCredit
} = useAccountListPageBase();

const settingsStore = useSettingsStore();
const userStore = useUserStore();
const accountsStore = useAccountsStore();
const creditCardCycleStore = useCreditCardCycleStore();

const { getRepaymentSummary, getRepaymentSourceName, getRepaymentLabel, needsRepaymentAttention } = useCreditCardRepaymentDisplayBase();

// Outline the cards that need attention, so an overdue card is recognizable without reading.
// The outline tone follows the badge tone: red for a bill due today or already overdue.
function repaymentCardClasses(summary: CreditCardRepaymentStateSummary | null): Record<string, boolean> {
    const level = summary?.state.level;

    return {
        'account-card--overdue': level === CreditCardRepaymentUiLevel.Overdue || level === CreditCardRepaymentUiLevel.DueToday,
        'account-card--urgent': level === CreditCardRepaymentUiLevel.Urgent
    };
}

const confirmDialog = useTemplateRef<ConfirmDialogType>('confirmDialog');
const snackbar = useTemplateRef<SnackBarType>('snackbar');
const editDialog = useTemplateRef<EditDialogType>('editDialog');
const reconciliationStatementDialog = useTemplateRef<ReconciliationStatementDialogType>('reconciliationStatementDialog');
const moveAllTransactionsDialog = useTemplateRef<MoveAllTransactionsDialogType>('moveAllTransactionsDialog');
const clearAllTransactionsDialog = useTemplateRef<ClearAllTransactionsDialogType>('clearAllTransactionsDialog');
const reshapeAccountsDialog = useTemplateRef<ReshapeAccountsDialogType>('reshapeAccountsDialog');

function getInitialAccountCategoryType(): number {
    if (typeof props.initCategoryType === 'string') {
        const categoryType = parseInt(props.initCategoryType, 10);

        if (Number.isInteger(categoryType) && AccountCategory.valueOf(categoryType)) {
            return categoryType;
        }
    }

    return defaultAccountCategory.value.type;
}

const activeAccountCategoryType = ref<number>(getInitialAccountCategoryType());
const activeTab = ref<string>('accountPage');
const activeSubAccount = ref<Record<string, string>>({});
const accountToShowReconciliationStatement = ref<Account | null>(null);
const alwaysShowNav = ref<boolean>(lgAndUp.value);
const showNav = ref<boolean>(lgAndUp.value);
const showAccountsIncludedInTotalDialog = ref<boolean>(false);
const showCustomDateRangeDialog = ref<boolean>(false);

const hideAccountCategoriesWithoutAccounts = computed<boolean>(() => settingsStore.appSettings.hideCategoriesWithoutAccounts);
const hasAnyVisibleAccount = computed<boolean>(() => accountsStore.allVisibleAccountsCount > 0);
const activeAccountCategory = computed<AccountCategory | undefined>(() => AccountCategory.valueOf(activeAccountCategoryType.value));
const activeAccountCategoryTotalBalance = computed<string>(() => accountCategoryTotalBalance(activeAccountCategory.value, false));
const activeCreditCardTotalAvailabeCredit = computed<string>(() => accountCategoryTotalBalance(activeAccountCategory.value, true));

const activeAccountCategoryVisibleAccountCount = computed<number>(() => {
    if (!activeAccountCategory.value) {
        return 0;
    }

    const categorizedAccounts = allCategorizedAccountsMap.value[activeAccountCategory.value.type];

    if (!categorizedAccounts || !categorizedAccounts.accounts || !categorizedAccounts.accounts.length) {
        return 0;
    }

    if (showHidden.value) {
        return categorizedAccounts.accounts.length;
    }

    let visibleCount = 0;

    for (const account of categorizedAccounts.accounts) {
        if (!account.hidden) {
            visibleCount++;
        }
    }

    return visibleCount;
});

function reload(force: boolean): void {
    loading.value = true;

    accountsStore.loadAllAccounts({
        force: force
    }).then(() => {
        loading.value = false;
        displayOrderModified.value = false;

        // The billing cycle amounts are what turns "还款日 12/25" into "已逾期 3 天". They are
        // loaded after the cards are rendered so the list never waits for the extra request, and
        // the badges upgrade themselves once the amounts arrive.
        creditCardCycleStore.loadCreditCardCycleAmounts(force).catch(() => {});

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

        if (error && error.isUpToDate) {
            displayOrderModified.value = false;
        }

        if (!error.processed) {
            snackbar.value?.showError(error);
        }
    });
}

function hasAccount(accountCategory: AccountCategory): boolean {
    return accountsStore.hasAccount(accountCategory, !showHidden.value);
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

function accountReconciliationStatementDateRanges(account: Account): LocalizedDateRange[] {
    return getAllDateRanges(DateRangeScene.Normal, {
        includeCustom: true,
        includeBillingCycle: !!accountsStore.getAccountStatementDate(account.id),
        includeLastReconciledTimeRange: userStore.currentUserUseLastReconciledTime && !!account.lastReconciledTime
    });
}

function add(): void {
    editDialog.value?.open({
        category: activeAccountCategoryType.value
    }).then(result => {
        if (result && result.message) {
            snackbar.value?.showMessage(result.message);
        }
    }).catch(error => {
        if (error) {
            snackbar.value?.showError(error);
        }
    });
}

function edit(account: Account): void {
    editDialog.value?.open({
        id: account.id,
        currentAccount: account
    }).then(result => {
        if (result && result.message) {
            snackbar.value?.showMessage(result.message);
        }

        if (accountsStore.accountListStateInvalid && !loading.value) {
            reload(false);
        }
    }).catch(error => {
        if (error) {
            snackbar.value?.showError(error);
        }
    });
}

function showReconciliationStatementDialog(account: Account, dateRangeType?: number): void {
    if (!isNumber(dateRangeType)) {
        const defualtDateRange = DateRange.valueOf(settingsStore.appSettings.reconciliationStatementButtonDefaultDateRangeTypeInDesktop);

        if (!defualtDateRange) {
            dateRangeType = DEFAULT_RECONCILIATION_STATEMENT_DATE_RANGE_IN_DESKTOP.type;
        } else if (defualtDateRange.isBillingCycle && !accountsStore.getAccountStatementDate(account.id)) {
            dateRangeType = DEFAULT_RECONCILIATION_STATEMENT_DATE_RANGE_IN_DESKTOP.type;
        } else if (defualtDateRange.isLastReconciledTimeRange && (!userStore.currentUserUseLastReconciledTime || !account.lastReconciledTime)) {
            dateRangeType = DEFAULT_RECONCILIATION_STATEMENT_DATE_RANGE_IN_DESKTOP.type;
        } else {
            dateRangeType = defualtDateRange.type;
        }
    }

    if (!isNumber(dateRangeType) || dateRangeType === DateRange.Custom.type) {
        accountToShowReconciliationStatement.value = account;
        showCustomDateRangeDialog.value = true;
        return;
    }

    let dateRange: TimeRangeAndDateType | null = null;

    if (DateRange.isBillingCycle(dateRangeType)) {
        dateRange = getDateRangeByBillingCycleDateType(dateRangeType, firstDayOfWeek.value, fiscalYearStart.value, accountsStore.getAccountStatementDate(account.id), accountsStore.getAccountStatementDateIncludeTransaction(account.id));
    } else if (DateRange.isLastReconciledTimeRange(dateRangeType)) {
        dateRange = getDateRangeByLastReconciledTimeRangeDateType(dateRangeType, account.lastReconciledTime);
    } else {
        dateRange = getDateRangeByDateType(dateRangeType, firstDayOfWeek.value, fiscalYearStart.value);
    }

    if (!dateRange) {
        return;
    }

    reconciliationStatementDialog.value?.open({
        accountId: account.id,
        startTime: dateRange.minTime,
        endTime: dateRange.maxTime
    });
}

function updateLastReconciledTime(account: Account): void {
    confirmDialog.value?.open('Are you sure you want to update the last reconciled time of this account to the current time?').then(() => {
        loading.value = true;

        accountsStore.updateAccountLastReconciledTime(account.id, getCurrentUnixTime()).then(() => {
            loading.value = false;
            snackbar.value?.showMessage('Last reconciled time have been updated');

            if (accountsStore.accountListStateInvalid && !loading.value) {
                reload(false);
            }

        }).catch(error => {
            loading.value = false;

            if (error) {
                snackbar.value?.showError(error);
            }
        });
    });
}

function canMarkCreditCardRepayment(account: Account | null | undefined): boolean {
    if (!account || account.category !== AccountCategory.CreditCard.type || account.creditCardIsEntityCard === false) {
        return false;
    }

    return !!account.creditCardRepaymentReminderEnabled;
}

function getCreditCardRepaymentStatus(account: Account | null | undefined): CreditCardRepaymentStatusResponse | undefined {
    if (!account) {
        return undefined;
    }

    return accountsStore.creditCardRepaymentStatusMap[account.id];
}

function isCreditCardRepaymentManuallyPaid(account: Account | null | undefined): boolean {
    const status = getCreditCardRepaymentStatus(account);

    return !!status && status.paid && status.source === CreditCardRepaymentStatusSource.Manual;
}

function toggleCreditCardRepayment(account: Account): void {
    const status = getCreditCardRepaymentStatus(account);
    const isManual = isCreditCardRepaymentManuallyPaid(account);
    const request = {
        id: account.id,
        scheduledDate: status?.scheduledDate
    };

    loading.value = true;

    const promise = isManual
        ? accountsStore.unmarkCreditCardRepaymentPaid(request)
        : accountsStore.markCreditCardRepaymentPaid(request);

    promise.then(() => {
        loading.value = false;
        snackbar.value?.showMessage(isManual ? 'Credit card repayment mark has been undone' : 'Credit card bill has been marked as repaid');
    }).catch(error => {
        loading.value = false;

        if (error) {
            snackbar.value?.showError(error);
        }
    });
}

function moveAllTransactions(account: Account): void {
    moveAllTransactionsDialog.value?.open(account).then(() => {
        snackbar.value?.showMessage('All transactions in this account have been moved.');

        if (accountsStore.accountListStateInvalid && !loading.value) {
            reload(false);
        }
    });
}

function clearAllTransactions(account: Account): void {
    clearAllTransactionsDialog.value?.open(account).then(() => {
        snackbar.value?.showMessage('All transactions in this account have been cleared');

        if (accountsStore.accountListStateInvalid && !loading.value) {
            reload(false);
        }
    });
}

function isSingleAccountOrSubAccountSelected(account: Account): boolean {
    return account.type === AccountType.SingleAccount.type || !!account.getSubAccount(activeSubAccount.value[account.id]);
}

function canSplitGroup(account: Account): boolean {
    return account.type === AccountType.MultiSubAccounts.type &&
        account.category !== AccountCategory.CreditCard.type &&
        (account.subAccounts?.length ?? 0) >= 2;
}

function reshapeAccount(account: Account, reshapeMode: 'group' | 'split'): void {
    reshapeAccountsDialog.value?.open(reshapeMode, account).then(() => {
        snackbar.value?.showMessage(tt('Account group has been created'));

        if (accountsStore.accountListStateInvalid && !loading.value) {
            reload(false);
        }
    });
}

function hide(account: Account, targetAccount: Account, hidden: boolean): void {
    loading.value = true;

    accountsStore.hideAccount({
        account: targetAccount,
        hidden: hidden
    }).then(() => {
        if (hidden && !showHidden.value && activeSubAccount.value[account.id]) {
            activeSubAccount.value[account.id] = '';
        }

        loading.value = false;
    }).catch(error => {
        loading.value = false;

        if (!error.processed) {
            snackbar.value?.showError(error);
        }
    });
}

function remove(account: Account): void {
    if (activeSubAccount.value[account.id]) {
        const subAccount: Account | null = account.getSubAccount(activeSubAccount.value[account.id]);

        if (!subAccount) {
            snackbar.value?.showMessage('Unable to delete this sub-account');
            return;
        }

        confirmDialog.value?.open('Are you sure you want to delete this sub-account?').then(() => {
            loading.value = true;

            accountsStore.deleteSubAccount({
                subAccount: subAccount
            }).then(() => {
                activeSubAccount.value[account.id] = '';
                loading.value = false;
            }).catch(error => {
                loading.value = false;

                if (!error.processed) {
                    snackbar.value?.showError(error);
                }
            });
        });
    } else {
        confirmDialog.value?.open('Are you sure you want to delete this account?').then(() => {
            loading.value = true;

            accountsStore.deleteAccount({
                account: account
            }).then(() => {
                loading.value = false;
            }).catch(error => {
                loading.value = false;

                if (!error.processed) {
                    snackbar.value?.showError(error);
                }
            });
        });
    }
}

function saveSortResult(): void {
    if (!displayOrderModified.value) {
        return;
    }

    loading.value = true;

    accountsStore.updateAccountDisplayOrders().then(() => {
        loading.value = false;
        displayOrderModified.value = false;
    }).catch(error => {
        loading.value = false;

        if (!error.processed) {
            snackbar.value?.showError(error);
        }
    });
}

function onMove(event: { moved: { element: { id: string }, oldIndex: number, newIndex: number } }): void {
    if (!event || !event.moved) {
        return;
    }

    const moveEvent = event.moved;

    if (!moveEvent.element || !moveEvent.element.id) {
        snackbar.value?.showMessage('Unable to move account');
        return;
    }

    accountsStore.changeAccountDisplayOrder({
        accountId: moveEvent.element.id,
        from: moveEvent.oldIndex,
        to: moveEvent.newIndex,
        updateListOrder: false,
        updateGlobalListOrder: true
    }).then(() => {
        displayOrderModified.value = true;
    }).catch(error => {
        snackbar.value?.showError(error);
    });
}

function onCustomDateRangeChanged(minUnixTime: number, maxUnixTime: number): void {
    if (!accountToShowReconciliationStatement.value) {
        snackbar.value?.showMessage('An error occurred');
        return;
    }

    showCustomDateRangeDialog.value = false;

    reconciliationStatementDialog.value?.open({
        accountId: accountToShowReconciliationStatement.value.id,
        startTime: minUnixTime,
        endTime: maxUnixTime
    });

    accountToShowReconciliationStatement.value = null;
}

function onShowDateRangeError(message: string): void {
    snackbar.value?.showError(message);
}

watch(lgAndUp, (newValue) => {
    alwaysShowNav.value = newValue;

    if (!showNav.value) {
        showNav.value = newValue;
    }
});

reload(false);
</script>

<style>
.account-category-tabs .nav-link {
    height: calc(var(--v-tabs-height) * 1.5);
}

.accounts-overview-title {
    line-height: 2rem !important;
    min-height: 52px;
    display: flex;
    align-items: flex-end;
}

.accounts-overview-amount {
    font-size: 1.5rem;
    color: rgba(var(--v-theme-on-background), var(--v-high-emphasis-opacity));
    overflow: hidden;
    text-overflow: ellipsis;
}

.accounts-overview-subtitle {
    font-size: 1rem;
    line-height: 1.75rem;
}

.account-card {
    > .v-card-item {
        padding-top: 0.875rem;
        padding-bottom: 0.875rem;
    }

    .account-title {
        font-size: 1rem;
        line-height: 1.5rem !important;
    }

    .account-title .account-name {
        color: rgba(var(--v-theme-on-background), var(--v-high-emphasis-opacity));
        /* the v-spacer owns the remaining space, so the currency stays next to the name */
        flex: 0 1 auto;
        min-width: 0;
    }

    .account-currency {
        font-size: 0.8rem;
        color: rgba(var(--v-theme-on-background), var(--v-medium-emphasis-opacity));
        flex: 0 1 auto;
        min-width: 0;
    }

    .account-subaccounts {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        min-height: 34px;
        overflow: visible;
        white-space: normal;

        &.v-btn-toggle {
            height: auto !important;
            padding: 0;
            border: none;
            border-radius: 0;

            > .v-btn {
                width: auto !important;
                max-width: 100%;
                flex: 0 0 auto;
                border: thin solid rgba(var(--v-border-color), var(--v-border-opacity)) !important;
                border-radius: 999px !important;

                &.v-btn--active {
                    border-color: rgb(var(--v-theme-primary)) !important;
                }
            }
        }
    }

    .account-toolbar {
        overflow-x: auto;
        white-space: nowrap;

        .v-btn {
            padding: 0 12px;
            min-height: 32px;
        }

        .hover-display {
            display: none;
        }

        &:hover .hover-display {
            display: inline-flex;
        }
    }

    .account-balance {
        font-size: 1.25rem;
        color: rgba(var(--v-theme-on-background), var(--v-high-emphasis-opacity));
    }
}

/* Outline the cards that need attention, so an overdue one is recognizable without reading */
.account-card--urgent {
    border-color: rgba(var(--v-theme-warning), 0.55);
}

.account-card--overdue {
    border-color: rgba(var(--v-theme-error), 0.6);
}

/* Marks a physical card that needs attention even while another tab is selected */
.subaccount-alert-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex: 0 0 auto;
    margin-inline-start: 6px;
    background-color: rgb(var(--v-theme-error));
}
</style>
