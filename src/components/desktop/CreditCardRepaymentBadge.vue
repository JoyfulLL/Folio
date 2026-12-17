<template>
    <v-chip v-if="shouldShow" class="repayment-badge" :class="`repayment-badge--${tone}`" size="x-small" label variant="flat"
            :aria-label="tooltipText">
        <v-icon v-if="iconPath" :icon="iconPath" size="x-small" class="me-1" />
        <span class="text-truncate">{{ label }}</span>
        <v-tooltip activator="parent" location="bottom">{{ tooltipText }}</v-tooltip>
    </v-chip>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { useI18n } from '@/locales/helpers.ts';
import { useCreditCardRepaymentDisplayBase } from '@/views/base/accounts/CreditCardRepaymentDisplayBase.ts';
import { CreditCardRepaymentUiLevel, type CreditCardRepaymentStateSummary } from '@/lib/credit_card_repayment_display.ts';

import {
    mdiAlertCircleOutline,
    mdiAlertOutline,
    mdiCheckCircleOutline,
    mdiClockOutline,
    mdiClockFast
} from '@mdi/js';

const props = defineProps<{
    summary: CreditCardRepaymentStateSummary | null;
    // Name of the physical card the badge refers to, shown when a card groups several of them
    sourceName?: string;
}>();

const { tt } = useI18n();
const { shouldShowRepaymentBadge, getRepaymentLabel, getRepaymentTone, getRepaymentIcon, formatRepaymentDate } = useCreditCardRepaymentDisplayBase();

const ICONS: Record<string, string> = {
    check: mdiCheckCircleOutline,
    clock: mdiClockOutline,
    clockFast: mdiClockFast,
    alert: mdiAlertOutline,
    error: mdiAlertCircleOutline
};

const level = computed<CreditCardRepaymentUiLevel>(() => props.summary?.state.level ?? CreditCardRepaymentUiLevel.NotConfigured);
const shouldShow = computed<boolean>(() => shouldShowRepaymentBadge(props.summary));
const tone = computed<string>(() => getRepaymentTone(level.value));
const iconPath = computed<string>(() => ICONS[getRepaymentIcon(level.value)] || '');
const label = computed<string>(() => {
    if (!props.summary) {
        return '';
    }

    const text = getRepaymentLabel(props.summary);

    return props.sourceName ? `${text} · ${props.sourceName}` : text;
});

const tooltipText = computed<string>(() => {
    if (!props.summary) {
        return '';
    }

    const { state } = props.summary;

    if (state.level === CreditCardRepaymentUiLevel.Paid) {
        return state.manual
            ? tt('pageSpecific.creditCardRepayment.repaidManuallyTip', { date: formatRepaymentDate(state.scheduledDate) })
            : tt('pageSpecific.creditCardRepayment.repaidTip', { date: formatRepaymentDate(state.scheduledDate) });
    } else if (state.level === CreditCardRepaymentUiLevel.Overdue) {
        return tt('pageSpecific.creditCardRepayment.overdueTip', { date: formatRepaymentDate(state.scheduledDate), days: Math.abs(state.daysLeft) });
    } else if (state.daysLeft <= 0) {
        return tt('pageSpecific.creditCardRepayment.dueTodayTip', { date: formatRepaymentDate(state.scheduledDate) });
    }

    return tt('pageSpecific.creditCardRepayment.dueInDaysTip', { date: formatRepaymentDate(state.scheduledDate), days: state.daysLeft });
});
</script>

<style>
.repayment-badge {
    max-width: 100%;
    flex: 0 0 auto;
    font-weight: 500;
    letter-spacing: 0;
}

.repayment-badge--muted {
    color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
    background-color: rgba(var(--v-theme-on-surface), 0.08);
}

.repayment-badge--success {
    color: rgb(var(--v-theme-success-darken-1));
    background-color: rgba(var(--v-theme-success), 0.14);
}

.repayment-badge--warning {
    color: rgb(var(--v-theme-warning-darken-1));
    background-color: rgba(var(--v-theme-warning), 0.16);
}

.repayment-badge--error {
    color: rgb(var(--v-theme-error-darken-1));
    background-color: rgba(var(--v-theme-error), 0.16);
}
</style>
