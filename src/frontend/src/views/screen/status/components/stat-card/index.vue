<template>
  <el-card class="stat-card" shadow="never">
    <template #header>
      <div class="stat-header">
        <span class="stat-title">{{ title }}</span>
        <div class="stat-desc">
          <slot name="desc"></slot>
        </div>
      </div>
    </template>
    <slot></slot>
  </el-card>
</template>

<script setup lang="ts">
defineProps(['title']);
</script>

<script lang="ts">
export default {
  name: 'StatCard',
};
</script>

<style scoped lang="scss">
.stat-card {
  height: 100%;
  box-sizing: border-box;
}

.stat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  min-height: 24px;

  .stat-title {
    font-size: 15px;
    font-weight: 600;
  }

  .stat-desc {
    font-size: 12px;
    color: var(--el-text-color-regular);
    text-align: right;
    line-height: 1.5;
  }
}
</style>
