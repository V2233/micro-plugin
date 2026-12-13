<template>
  <div class="app-page-title">
    <div class="app-page-title__main">
      <h1 class="app-page-title__text">{{ titleText }}</h1>
      <p v-if="subtitleText" class="app-page-title__subtitle">{{ subtitleText }}</p>
    </div>
    <div v-if="$slots.default" class="app-page-title__actions">
      <slot></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const props = withDefaults(
  defineProps<{
    title?: string;
    subtitle?: string;
  }>(),
  {
    title: '',
    subtitle: '',
  }
);

const route = useRoute();

const titleText = computed(() => props.title || String(route.meta.title || ''));
const subtitleText = computed(() => props.subtitle);
</script>

<style scoped lang="scss">
.app-page-title {
  display: flex;
  flex-shrink: 0;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 16px;

  &__main {
    min-width: 0;
  }

  &__text {
    margin: 0;
    font-size: 22px;
    font-weight: 600;
    line-height: 1.35;
    color: var(--el-text-color-primary);
  }

  &__subtitle {
    margin: 4px 0 0;
    font-size: 13px;
    line-height: 1.5;
    color: var(--el-text-color-regular);
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
}
</style>
