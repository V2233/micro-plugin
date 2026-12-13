<template>
  <StatCard title="Node 内存">
    <template #desc>
      {{ nodeData?.info?.occupy ? `占系统内存 ${Math.round(nodeData.info.occupy * 100)}%` : '' }}
    </template>

    <div class="node-stats">
      <div class="node-stat">
        <span>RSS</span>
        <b>{{ nodeData?.info?.rss || '-' }}</b>
      </div>
      <div class="node-stat">
        <span>堆总量</span>
        <b>{{ nodeData?.info?.heapTotal || '-' }}</b>
      </div>
      <div class="node-stat">
        <span>堆已用</span>
        <b>{{ nodeData?.info?.heapUsed || '-' }}</b>
      </div>
    </div>

    <div class="chart" ref="chartEl"></div>
  </StatCard>
</template>

<script setup lang="ts">
import * as echarts from 'echarts';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import StatCard from '../stat-card/index.vue';

const props = defineProps(['nodeData']);

const chartEl = ref<HTMLElement>();
let chart: echarts.ECharts | undefined;

const cssVar = (name: string, fallback: string) => {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
};

const parseSize = (value: string) => Number(String(value ?? '').replace(/[^\d.]/g, '')) || 0;

const render = () => {
  if (!chart) return;

  const heapUsed = parseSize(props.nodeData?.info?.heapUsed);
  const heapTotal = parseSize(props.nodeData?.info?.heapTotal);
  const free = Math.max(heapTotal - heapUsed, 0);

  chart.setOption(
    {
      tooltip: {
        trigger: 'item',
        confine: true,
        formatter: '{b}: {c} MB ({d}%)',
      },
      legend: {
        bottom: 0,
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: {
          color: cssVar('--el-text-color-regular', '#606266'),
          fontSize: 12,
        },
      },
      color: [
        cssVar('--el-color-primary', '#409eff'),
        cssVar('--el-fill-color', '#f0f2f5'),
      ],
      series: [
        {
          type: 'pie',
          radius: ['52%', '72%'],
          center: ['50%', '44%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderColor: 'transparent',
            borderWidth: 2,
            borderRadius: 6,
          },
          label: { show: false },
          labelLine: { show: false },
          data: [
            { value: heapUsed, name: '已用堆' },
            { value: free, name: '可用堆' },
          ],
        },
      ],
    },
    true
  );
};

const resize = () => chart?.resize();

onMounted(() => {
  if (!chartEl.value) return;
  chart = echarts.init(chartEl.value);
  render();
  window.addEventListener('resize', resize);
});

watch(() => props.nodeData, render, { deep: true });

onBeforeUnmount(() => {
  window.removeEventListener('resize', resize);
  chart?.dispose();
});
</script>

<style scoped lang="scss">
.node-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(80px, 1fr));
  gap: 8px;
  margin: 2px 0 4px;
}

.node-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--el-fill-color-lighter);

  span {
    font-size: 11.5px;
    color: var(--el-text-color-regular);
  }

  b {
    font-size: 13px;
    font-weight: 600;
    color: var(--el-text-color-primary);
    word-break: break-all;
  }
}

.chart {
  width: 100%;
  height: 170px;
}
</style>