<template>
  <StatCard title="磁盘占用">
    <div v-if="diskList.length" class="disk-list">
      <div class="disk-item" v-for="item in diskList" :key="item.fs + item.mount">
        <div class="disk-head">
          <span class="disk-name">
            {{ item.fs }}
            <em v-if="item.mount && item.mount !== item.fs">({{ item.mount }})</em>
          </span>
          <span class="disk-size">{{ item.used }} / {{ item.size }}</span>
        </div>
        <el-progress
          :percentage="item.percent"
          :stroke-width="10"
          :color="item.color"
          :show-text="false"
        />
        <div class="disk-percent">{{ item.percent }}%</div>
      </div>
    </div>
    <el-empty v-else description="暂无磁盘信息" :image-size="72" />
  </StatCard>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import StatCard from '../stat-card/index.vue';

const props = defineProps(['diskSize', 'swapData']);

const cssVar = (name: string, fallback: string) => {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
};

const getColor = (percent: number) => {
  if (percent >= 80) return cssVar('--el-color-danger', '#f56c6c');
  if (percent >= 60) return cssVar('--el-color-warning', '#e6a23c');
  return cssVar('--el-color-primary', '#409eff');
};

const diskList = computed(() => {
  const list: any[] = Array.isArray(props.diskSize) ? [...props.diskSize] : [];

  if (props.swapData?.info?.length) {
    list.push({
      fs: props.swapData.title || 'SWAP',
      mount: '',
      used: props.swapData.info[0],
      size: props.swapData.info[1],
      percentage: Number(props.swapData.percentage ?? 0) / 100,
    });
  }

  return list.map((item: any) => {
    const percent = Math.min(100, Math.max(0, Math.round(Number(item.percentage || 0) * 100)));
    return {
      ...item,
      percent,
      color: getColor(percent),
    };
  });
});
</script>

<style scoped lang="scss">
.disk-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 4px 0;
}

.disk-item {
  position: relative;
}

.disk-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
  font-size: 12.5px;

  .disk-name {
    font-weight: 500;
    color: var(--el-text-color-primary);
    word-break: break-all;

    em {
      font-style: normal;
      font-size: 11.5px;
      color: var(--el-text-color-regular);
    }
  }

  .disk-size {
    flex-shrink: 0;
    color: var(--el-text-color-regular);
  }
}

.disk-percent {
  margin-top: 4px;
  text-align: right;
  font-size: 12px;
  color: var(--el-text-color-regular);
}
</style>
