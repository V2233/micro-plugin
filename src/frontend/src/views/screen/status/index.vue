<template>
  <div class="status-page" ref="pageRef">
    <div class="page-head">
      <div class="head-info">
        <div class="page-title">运行状态</div>
        <div class="page-subtitle">系统与 Bot 实时运行信息</div>
      </div>
      <div class="head-actions">
        <span class="clock">{{ clock }}</span>
        <el-button icon="Refresh" :loading="panelStore.refreshing" @click="refresh">刷新</el-button>
        <el-button icon="FullScreen" @click="toggleFullScreen">全屏</el-button>
      </div>
    </div>

    <div class="stat-grid" v-loading="loading">
      <Cpu v-if="stateData.cpuInfo" :cpuData="stateData.cpuInfo" />
      <Ram v-if="stateData.ramInfo" :ramData="stateData.ramInfo" />
      <Gpu v-if="stateData.gpuInfo" :gpuData="stateData.gpuInfo" />
      <Disk
        v-if="stateData.diskSizeInfo"
        :diskSize="stateData.diskSizeInfo"
        :swapData="stateData.swapInfo"
      />
      <Heap v-if="stateData.nodeInfo" :nodeData="stateData.nodeInfo" />
      <Other
        v-if="stateData.otherInfo"
        :otherData="stateData.otherInfo"
        :networkData="stateData.networkInfo || []"
      />
    </div>

    <div class="wide-grid">
      <Line />
      <Rank />
    </div>

    <Main class="message-block" />
  </div>
</template>

<script setup lang="ts">
import Cpu from './components/cpu/index.vue';
import Ram from './components/ram/index.vue';
import Gpu from './components/gpu/index.vue';
import Disk from './components/disk/index.vue';
import Heap from './components/heap/index.vue';
import Other from './components/other/index.vue';
import Line from './components/line/index.vue';
import Rank from './components/rank/index.vue';
import Main from './components/main/index.vue';

import moment from 'moment';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import usePanelStore from '@/store/modules/panel';

const panelStore = usePanelStore();

const pageRef = ref<HTMLElement>();
const clock = ref(moment().format('YYYY-MM-DD HH:mm:ss'));

const stateData = computed(() => panelStore.statusData || {});
const loading = computed(() => !stateData.value.cpuInfo);

let clockId: any;

const refresh = () => {
  panelStore.requestStatus();
};

const toggleFullScreen = () => {
  if (!document.fullscreenElement) {
    pageRef.value?.requestFullscreen?.().catch(err => {
      console.error('全屏请求失败:', err);
    });
  } else {
    document.exitFullscreen?.();
  }
};

onMounted(() => {
  // 页面数据全部来自面板 WebSocket，连接由布局统一建立
  panelStore.connect();
  if (!stateData.value.cpuInfo) {
    panelStore.requestStatus();
  }

  clockId = setInterval(() => {
    clock.value = moment().format('YYYY-MM-DD HH:mm:ss');
  }, 1000);
});

onBeforeUnmount(() => {
  clearInterval(clockId);
});
</script>

<style scoped lang="scss">
.status-page {
  width: 100%;
  box-sizing: border-box;
  padding-bottom: 8px;
}

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 20px;

  .page-title {
    font-size: 22px;
    font-weight: 600;
    line-height: 1.4;
  }

  .page-subtitle {
    margin-top: 6px;
    font-size: 13px;
    color: var(--el-text-color-regular);
  }

  .head-actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .clock {
    font-size: 13px;
    color: var(--el-text-color-regular);
    font-variant-numeric: tabular-nums;
  }
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: 20px;
  align-items: stretch;
  min-height: 120px;
}

.wide-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(min(100%, 280px), 1fr);
  gap: 20px;
  margin-top: 20px;
  align-items: stretch;
}

.message-block {
  margin-top: 20px;
}

@media (max-width: 1000px) {
  .wide-grid {
    grid-template-columns: 1fr;
  }
}
</style>
