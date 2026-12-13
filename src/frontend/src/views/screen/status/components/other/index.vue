<template>
  <StatCard title="系统信息">
    <div class="info-list">
      <div class="info-item" v-for="(item, index) in otherData" :key="`other-${index}`">
        <span class="label">{{ item.first }}</span>
        <span class="value" :title="formatTail(item.tail)">{{ formatTail(item.tail) }}</span>
      </div>

      <div class="info-item" v-for="(item, index) in networkData" :key="`net-${index}`">
        <span class="label">网络 · {{ item.iface }}</span>
        <span class="value">↓ {{ item.rx_bytes }} / ↑ {{ item.tx_bytes }}</span>
      </div>
    </div>
  </StatCard>
</template>

<script setup lang="ts">
import StatCard from '../stat-card/index.vue';

defineProps(['otherData', 'networkData']);

const formatTail = (tail: any) => {
  if (tail && typeof tail === 'object') {
    return [tail.node ? `node ${tail.node}` : '', tail.git ? `git ${tail.git}` : '']
      .filter(Boolean)
      .join(' · ');
  }
  return String(tail ?? '-');
};
</script>

<style scoped lang="scss">
.info-list {
  display: flex;
  flex-direction: column;
}

.info-item {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding: 9px 0;
  font-size: 12.5px;
  line-height: 1.5;

  & + .info-item {
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .label {
    flex-shrink: 0;
    color: var(--el-text-color-regular);
  }

  .value {
    text-align: right;
    color: var(--el-text-color-primary);
    word-break: break-all;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
