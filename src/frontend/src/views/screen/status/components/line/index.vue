<template>
  <StatCard :title="`消息流量（qps: 条/${screenStore.settings.qpsInterval}秒）`">
    <div class="chart" ref="chartEl"></div>
  </StatCard>
</template>

<script setup lang="ts">
import * as echarts from 'echarts';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import StatCard from '../stat-card/index.vue';
import useScreenStore from '@/store/modules/screen';

const screenStore = useScreenStore();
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

const render = () => {
  if (!chart) return;

  const primary = cssVar('--el-color-primary', '#409eff');
  const axisColor = cssVar('--el-text-color-regular', '#606266');
  const splitColor = cssVar('--el-border-color-lighter', '#ebeef5');

  chart.setOption(
    {
      tooltip: {
        trigger: 'axis',
        confine: true,
      },
      grid: {
        left: 44,
        top: 20,
        right: 20,
        bottom: 28,
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: screenStore.msgQps.map(item => item.time),
        axisLine: { lineStyle: { color: splitColor } },
        axisTick: { show: false },
        axisLabel: { color: axisColor, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: splitColor, type: 'dashed' } },
        axisLine: { show: false },
        axisLabel: { color: axisColor, fontSize: 11 },
      },
      series: [
        {
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 5,
          data: screenStore.msgQps.map(item => item.qps),
          lineStyle: { width: 2, color: primary },
          itemStyle: { color: primary },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: withAlpha(primary, 0.24) },
                { offset: 1, color: withAlpha(primary, 0.02) },
              ],
            },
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

watch(
  () => screenStore.msgQps,
  () => {
    render();
  },
  { deep: true }
);

onBeforeUnmount(() => {
  window.removeEventListener('resize', resize);
  chart?.dispose();
});
</script>

<style scoped lang="scss">
.chart {
  width: 100%;
  height: 230px;
}
</style>
