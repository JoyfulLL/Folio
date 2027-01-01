<template>
    <div class="refund-timeline">
        <div class="refund-timeline-header">
            <span class="refund-timeline-title">{{ tt('Refund Records') }}</span>
            <span class="refund-timeline-status" v-if="statusText">{{ statusText }}</span>
        </div>

        <ol class="refund-timeline-list">
            <li class="refund-timeline-item" :class="{ 'refund-timeline-item-last': idx === entries.length - 1 }"
                :key="entry.key" v-for="(entry, idx) in entries">
                <span class="refund-timeline-marker" aria-hidden="true">
                    <svg class="refund-timeline-check" viewBox="0 0 24 24" role="presentation" focusable="false">
                        <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" fill="currentColor" />
                    </svg>
                </span>
                <component :is="entry.target ? 'button' : 'div'" class="refund-timeline-content"
                          :class="{ 'refund-timeline-content-clickable': !!entry.target }"
                          :type="entry.target ? 'button' : undefined"
                          @click="onEntryClick(entry)">
                    <div class="refund-timeline-item-title">
                        <span>{{ entry.title }}</span>
                        <span class="refund-timeline-item-amount" :class="entry.amountClass">{{ entry.amount }}</span>
                    </div>
                    <div class="refund-timeline-item-detail" v-if="entry.detail">{{ entry.detail }}</div>
                    <div class="refund-timeline-item-time">{{ entry.time }}</div>
                </component>
            </li>
        </ol>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { useI18n } from '@/locales/helpers.ts';

import { DISPLAY_HIDDEN_AMOUNT } from '@/consts/numeral.ts';

import { Transaction } from '@/models/transaction.ts';

import { parseBigDecimal } from '@/lib/numeral.ts';
import { parseDateTimeFromUnixTimeWithTimezoneOffset } from '@/lib/datetime.ts';

interface RefundTimelineEntry {
    key: string;
    title: string;
    amount: string;
    amountClass: string;
    detail: string;
    time: string;
    // the transaction which will be opened when this entry is clicked, undefined if the entry is the transaction currently shown
    target?: {
        type: 'original' | 'refund';
        transaction: Transaction;
    };
}

const props = defineProps<{
    // an expense transaction with its refund transactions loaded in detail,
    // or a refund transaction with its original transaction loaded in detail
    transaction: Transaction;
    currency: string;
}>();

const emit = defineEmits<{
    originalTransactionClick: [originalTransaction: Transaction];
    refundClick: [refund: Transaction];
}>();

const { tt, formatAmountToLocalizedNumeralsWithCurrency, formatDateTimeToLongDate, formatDateTimeToShortTime } = useI18n();

const originalTransaction = computed<Transaction | undefined>(() => props.transaction.originalTransaction);

const isRefundMode = computed<boolean>(() => !!originalTransaction.value && !!props.transaction.originalTransactionId);

const statusText = computed<string>(() => {
    if (isRefundMode.value) {
        return tt('Refunded');
    }

    if (props.transaction.refundedAmount >= props.transaction.sourceAmount) {
        return tt('Fully Refunded');
    }

    return tt('Partially Refunded');
});

const entries = computed<RefundTimelineEntry[]>(() => {
    if (isRefundMode.value && originalTransaction.value) {
        return [
            createEntry(`original-${originalTransaction.value.id}`, tt('Expense'), originalTransaction.value, 'text-expense', getExpenseDetail(originalTransaction.value), { type: 'original', transaction: originalTransaction.value }),
            createEntry(`refund-${props.transaction.id}`, tt('Refund'), props.transaction, 'text-income', getRefundDetail(props.transaction))
        ];
    }

    const items: RefundTimelineEntry[] = [
        createEntry(`expense-${props.transaction.id}`, tt('Expense'), props.transaction, 'text-expense', getExpenseDetail(props.transaction))
    ];

    const refunds = [...(props.transaction.refunds || [])].sort((a, b) => (a.time - b.time) || a.id.localeCompare(b.id));

    for (const refund of refunds) {
        items.push(createEntry(`refund-${refund.id}`, tt('Refund'), refund, 'text-income', getRefundDetail(refund), { type: 'refund', transaction: refund }));
    }

    return items;
});

function createEntry(key: string, title: string, transaction: Transaction, amountClass: string, detail: string, target?: RefundTimelineEntry['target']): RefundTimelineEntry {
    return {
        key,
        title,
        amount: getDisplayAmount(transaction.sourceAmount, transaction.hideAmount),
        amountClass,
        detail,
        time: getDisplayTime(transaction.time, transaction.utcOffset),
        target
    };
}

function onEntryClick(entry: RefundTimelineEntry): void {
    if (!entry.target) {
        return;
    }

    if (entry.target.type === 'original') {
        emit('originalTransactionClick', entry.target.transaction);
    } else {
        emit('refundClick', entry.target.transaction);
    }
}

function getDisplayAmount(amount: number, hideAmount: boolean): string {
    if (hideAmount) {
        return formatAmountToLocalizedNumeralsWithCurrency(DISPLAY_HIDDEN_AMOUNT, props.currency);
    }

    return formatAmountToLocalizedNumeralsWithCurrency(parseBigDecimal(amount), props.currency);
}

function getExpenseDetail(transaction: Transaction): string {
    return [transaction.category?.name, transaction.sourceAccount?.name].filter(Boolean).join(' · ');
}

function getRefundDetail(transaction: Transaction): string {
    return [transaction.sourceAccount?.name, transaction.comment].filter(Boolean).join(' · ');
}

function getDisplayTime(time: number, utcOffset: number): string {
    const dateTime = parseDateTimeFromUnixTimeWithTimezoneOffset(time, utcOffset);
    return `${formatDateTimeToLongDate(dateTime)} ${formatDateTimeToShortTime(dateTime)}`;
}
</script>

<style scoped>
.refund-timeline {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
}

.refund-timeline-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
}

.refund-timeline-title {
    font-weight: 600;
}

.refund-timeline-status {
    font-size: var(--ebk-smaller-font-size, 0.8125rem);
    color: rgba(var(--v-theme-on-surface, 128, 128, 128), 0.7);
}

.refund-timeline-list {
    list-style: none;
    margin: 0;
    padding: 0;
}

.refund-timeline-item {
    position: relative;
    display: flex;
    gap: 0.75rem;
    padding-bottom: 1rem;
}

.refund-timeline-item-last {
    padding-bottom: 0;
}

.refund-timeline-marker {
    position: relative;
    z-index: 1;
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.25rem;
    height: 1.25rem;
    margin-top: 0.125rem;
    border-radius: 50%;
    color: #ffffff;
    background-color: var(--f7-theme-color, rgb(var(--v-theme-primary)));
}

.refund-timeline-check {
    width: 0.875rem;
    height: 0.875rem;
}

/* vertical line between markers */
.refund-timeline-item:not(.refund-timeline-item-last)::before {
    content: '';
    position: absolute;
    top: 1.375rem;
    bottom: -0.125rem;
    left: 0.5625rem;
    width: 2px;
    background-color: rgba(var(--v-theme-on-surface, 128, 128, 128), 0.18);
}

.refund-timeline-content {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 0;
    flex: 1 1 auto;
    text-align: start;
}

/* reset button styles for entries which can be clicked to open the related transaction */
.refund-timeline-content-clickable {
    appearance: none;
    border: none;
    margin: 0;
    padding: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
}

.refund-timeline-content-clickable:hover .refund-timeline-item-title,
.refund-timeline-content-clickable:focus-visible .refund-timeline-item-title {
    text-decoration: underline;
}

.refund-timeline-content-clickable:focus-visible {
    outline: 2px solid var(--f7-theme-color, rgb(var(--v-theme-primary)));
    outline-offset: 4px;
    border-radius: 0.25rem;
}

.refund-timeline-item-title {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
    font-weight: 500;
}

.refund-timeline-item-amount {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}

.refund-timeline-item-detail {
    padding: 0.5rem 0.75rem;
    border-radius: 0.5rem;
    background-color: rgba(var(--v-theme-on-surface, 128, 128, 128), 0.08);
    color: rgba(var(--v-theme-on-surface, 128, 128, 128), 0.8);
    font-size: var(--ebk-smaller-font-size, 0.8125rem);
    overflow-wrap: anywhere;
}

.refund-timeline-item-time {
    font-size: var(--ebk-smaller-font-size, 0.8125rem);
    color: rgba(var(--v-theme-on-surface, 128, 128, 128), 0.6);
}
</style>
