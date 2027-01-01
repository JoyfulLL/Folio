<template>
    <div class="scrollable-chip-bar"
         :class="{ 'scrollable-chip-bar--left': canScrollLeft, 'scrollable-chip-bar--right': canScrollRight }">
        <div ref="scroller" class="scrollable-chip-bar__scroller" @scroll.passive="updateScrollState">
            <slot />
        </div>
        <button type="button"
                class="scrollable-chip-bar__arrow scrollable-chip-bar__arrow--left"
                v-show="canScrollLeft"
                :aria-label="tt('Scroll Left')"
                @click="scrollByDirection(-1)">
            <v-icon :icon="mdiChevronLeft" size="18" />
        </button>
        <button type="button"
                class="scrollable-chip-bar__arrow scrollable-chip-bar__arrow--right"
                v-show="canScrollRight"
                :aria-label="tt('Scroll Right')"
                @click="scrollByDirection(1)">
            <v-icon :icon="mdiChevronRight" size="18" />
        </button>
    </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

import { useI18n } from '@/locales/helpers.ts';

import {
    mdiChevronLeft,
    mdiChevronRight
} from '@mdi/js';

const { tt } = useI18n();

const scroller = ref<HTMLElement | null>(null);
const canScrollLeft = ref<boolean>(false);
const canScrollRight = ref<boolean>(false);

let resizeObserver: ResizeObserver | null = null;

function updateScrollState(): void {
    const el = scroller.value;

    if (!el) {
        canScrollLeft.value = false;
        canScrollRight.value = false;
        return;
    }

    canScrollLeft.value = el.scrollLeft > 1;
    canScrollRight.value = el.scrollWidth - el.clientWidth - el.scrollLeft > 1;
}

function scrollByDirection(direction: -1 | 1): void {
    const el = scroller.value;

    if (!el) {
        return;
    }

    const distance = Math.max(Math.round(el.clientWidth * 0.7), 120);
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
}

onMounted(() => {
    nextTick(updateScrollState);

    if (scroller.value) {
        // the chip group is a single child of the scroller, observing it catches hidden chip toggles
        resizeObserver = new ResizeObserver(updateScrollState);
        resizeObserver.observe(scroller.value);

        for (const child of Array.from(scroller.value.children)) {
            resizeObserver.observe(child);
        }
    }

    window.addEventListener('resize', updateScrollState);
});

onBeforeUnmount(() => {
    resizeObserver?.disconnect();
    resizeObserver = null;
    window.removeEventListener('resize', updateScrollState);
});
</script>

<style>
.scrollable-chip-bar {
    position: relative;
    width: 100%;
    min-width: 0;
}

.scrollable-chip-bar__scroller {
    display: flex;
    align-items: center;
    min-width: 0;
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
}

.scrollable-chip-bar__scroller::-webkit-scrollbar {
    display: none;
}

.scrollable-chip-bar__scroller > * {
    flex: 0 0 auto;
}

.scrollable-chip-bar--left .scrollable-chip-bar__scroller {
    -webkit-mask-image: linear-gradient(to right, transparent 0, #000 26px, #000 100%);
    mask-image: linear-gradient(to right, transparent 0, #000 26px, #000 100%);
}

.scrollable-chip-bar--right .scrollable-chip-bar__scroller {
    -webkit-mask-image: linear-gradient(to left, transparent 0, #000 26px, #000 100%);
    mask-image: linear-gradient(to left, transparent 0, #000 26px, #000 100%);
}

.scrollable-chip-bar--left.scrollable-chip-bar--right .scrollable-chip-bar__scroller {
    -webkit-mask-image: linear-gradient(to right, transparent 0, #000 26px, #000 calc(100% - 26px), transparent 100%);
    mask-image: linear-gradient(to right, transparent 0, #000 26px, #000 calc(100% - 26px), transparent 100%);
}

.scrollable-chip-bar__arrow {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    z-index: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    padding: 0;
    border: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
    border-radius: 50%;
    background-color: rgb(var(--v-theme-surface));
    color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
    cursor: pointer;
}

.scrollable-chip-bar__arrow:hover {
    border-color: rgb(var(--v-theme-primary));
    color: rgb(var(--v-theme-primary));
}

.scrollable-chip-bar__arrow--left {
    left: 0;
}

.scrollable-chip-bar__arrow--right {
    right: 0;
}
</style>
