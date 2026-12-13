<template>
  <StatCard title="GPU 占用">
    <template #desc>{{ gpuData?.info?.model }}</template>
    <div class="chart" ref="chartEl"></div>
    <div class="chart-foot">
      {{ gpuData?.info?.used }} / {{ gpuData?.info?.total }} GB
      <span v-if="gpuData?.info?.temperatureGpu"> · {{ gpuData?.info?.temperatureGpu }}</span>
    </div>
  </StatCard>
</template>

<script setup lang="ts">
import * as echarts from 'echarts';
import 'echarts-liquidfill';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import StatCard from '../stat-card/index.vue';

const props = defineProps(['gpuData']);

const chartEl = ref<HTMLElement>();
let chart: echarts.ECharts | undefined;

const cssVar = (name: string, fallback: string) => {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
};

const withAlpha = (color: string, alpha: number) => {
  if (!color.startsWith('#')) return color;
  const hex =
    color.length === 4
      ? `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`
      : color;
  return `${hex}${Math.round(alpha * 255)
    .toString(16)
    .padStart(2, '0')}`;
};

const getValue = () => Number(props.gpuData?.inner ?? 0);

const getColor = () => {
  const value = getValue();
  if (value >= 0.8) return cssVar('--el-color-danger', '#f56c6c');
  if (value >= 0.6) return cssVar('--el-color-warning', '#e6a23c');
  return cssVar('--el-color-primary', '#409eff');
};

const render = () => {
  if (!chart) return;

  const value = getValue();
  const color = getColor();

  chart.setOption(
    {
      tooltip: { show: false },
      series: [
        {
          type: 'liquidFill',
          radius: '76%',
          data: [
            { value, itemStyle: { color: withAlpha(color, 0.75) } },
            { value: Math.max(value - 0.02, 0), itemStyle: { color: withAlpha(color, 0.4) } },
          ],
          backgroundStyle: { color: withAlpha(color, 0.08) },
          outline: {
            show: true,
            borderDistance: 6,
            itemStyle: {
              color: 'transparent',
              borderColor: withAlpha(color, 0.35),
              borderWidth: 2,
              shadowBlur: 0,
            },
          },
          label: {
            formatter: () => `${Math.round(value * 100)}%`,
            color: cssVar('--el-text-color-primary', '#303133'),
            fontSize: 26,
            fontWeight: 600,
          },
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

watch(() => props.gpuData, render, { deep: true });

onBeforeUnmount(() => {
  window.removeEventListener('resize', resize);
  chart?.dispose();
});
</script>

<style scoped lang="scss">
.chart {
  width: 100%;
  height: 190px;
}

.chart-foot {
  text-align: center;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-regular);
}
</style>
