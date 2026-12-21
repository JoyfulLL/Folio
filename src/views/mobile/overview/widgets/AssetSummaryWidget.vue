<template>
    <f7-card class="account-overview-card folio-hero-card no-margin-top margin-bottom" :class="{ 'skeleton-text': loading, 'folio-account-strip': scene === 'accountList' }" :style="cardStyle">
        <f7-card-header class="display-block" :style="cardHeaderStyle">
            <p class="no-margin folio-hero-eyebrow">
                <small class="card-header-content" v-if="loading">Net assets</small>
                <small class="card-header-content" v-else-if="!loading">{{ tt('Net assets') }}</small>
            </p>
            <p class="no-margin folio-hero-amount">
                <span class="net-assets" v-if="loading">0.00 USD</span>
                <span class="net-assets" v-else-if="!loading">{{ netAssets }}</span>
                <f7-link class="display-inline-flex margin-inline-start-half" :style="iconStyle"
                         :aria-label="showAccountBalance ? tt('Hide Account Balance') : tt('Show Account Balance')"
                         @click="showAccountBalance = !showAccountBalance"
                         v-if="scene === 'accountList'">
                    <f7-icon class="ebk-hide-icon" :f7="showAccountBalance ? 'eye_slash_fill' : 'eye_fill'"></f7-icon>
                </f7-link>
            </p>
            <p class="no-margin">
                <small class="account-overview-info folio-hero-meta" v-if="loading">
                    <span>Total assets | Total liabilities</span>
                </small>
                <small class="account-overview-info folio-hero-meta" v-else-if="!loading">
                    <span>{{ tt('Total assets') }}</span>
                    <span>{{ totalAssets }}</span>
                    <span>|</span>
                    <span>{{ tt('Total liabilities') }}</span>
                    <span>{{ totalLiabilities }}</span>
                </small>
            </p>
        </f7-card-header>
    </f7-card>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { useI18n } from '@/locales/helpers.ts';
import { useAssetSummaryWidgetBase } from '@/views/base/overview/AssetSummaryWidgetBase.ts';

import { useEnvironmentsStore } from '@/stores/environment.ts';

import type { ColorValue } from '@/core/color.ts';
import {
    DEFAULT_MOBILE_OVERVIEW_WIDGET_LIGHT_BACKGROUND_COLOR,
    DEFAULT_MOBILE_OVERVIEW_WIDGET_DARK_BACKGROUND_COLOR
} from '@/consts/color.ts';

import { getDisplayColor, getContrastTextColor, getContrastIconColor } from '@/lib/color.ts';

const props = defineProps<{
    loading: boolean;
    scene: 'overview' | 'accountList';
    height?: number;
    lightBackgroundColor?: ColorValue;
    darkBackgroundColor?: ColorValue;
}>();

const { tt } = useI18n();

const {
    showAccountBalance,
    netAssets,
    totalAssets,
    totalLiabilities
} = useAssetSummaryWidgetBase(props.scene);

const environmentsStore = useEnvironmentsStore();

const isDarkMode = computed<boolean>(() => environmentsStore.framework7DarkMode || false);
const backgroundColor = computed<ColorValue>(() => isDarkMode.value ?
    props.darkBackgroundColor ?? DEFAULT_MOBILE_OVERVIEW_WIDGET_DARK_BACKGROUND_COLOR :
    props.lightBackgroundColor ?? DEFAULT_MOBILE_OVERVIEW_WIDGET_LIGHT_BACKGROUND_COLOR);
const foregroundColor = computed<ColorValue>(() => getContrastTextColor(backgroundColor.value));
const iconColor = computed<ColorValue>(() => getContrastIconColor(backgroundColor.value));

const cardStyle = computed<Record<string, string>>(() => ({
    'background-color': getDisplayColor(backgroundColor.value),
    'color': getDisplayColor(foregroundColor.value)
}));

const cardHeaderStyle = computed<Record<string, string>>(() => {
    const finalStyle: Record<string, string> = {
        color: getDisplayColor(foregroundColor.value)
    };

    if (props.scene === 'accountList') {
        finalStyle['padding-top'] = '14px';
    } else if (props.height === 1) {
        finalStyle['padding-top'] = '10px';
    } else if (props.height === 2) {
        finalStyle['padding-top'] = '60px';
    } else {
        finalStyle['padding-top'] = '120px';
    }

    return finalStyle;
});

const iconStyle = computed<Record<string, string>>(() => ({
    color: getDisplayColor(iconColor.value),
    opacity: '1'
}));
</script>
