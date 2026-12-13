<template>
  <StatCard title="显示设置">
    <div class="setting-list">
      <div class="setting-item">
        <span class="setting-label">自动滚动消息</span>
        <el-switch v-model="screenStore.settings.isAutoScroll" size="small" />
      </div>

      <div class="setting-item">
        <span class="setting-label">自动刷新状态</span>
        <el-switch
          v-model="screenStore.settings.isAutoUpdated"
          size="small"
          @change="saveConfig"
        />
      </div>

      <div class="setting-item">
        <span class="setting-label">刷新间隔</span>
        <div class="setting-control">
          <el-input-number
            v-model="screenStore.settings.updateInterval"
            :min="0.5"
            :max="120"
            size="small"
            controls-position="right"
            @change="saveConfig"
          />
          <span class="unit">秒</span>
        </div>
      </div>

      <div class="setting-item">
        <span class="setting-label">消息字号</span>
        <div class="setting-control slider-control">
          <el-slider v-model="screenStore.settings.fontSize" :min="12" :max="50" size="small" />
        </div>
      </div>

      <div class="setting-item">
        <span class="setting-label">图片宽度</span>
        <div class="setting-control slider-control">
          <el-slider v-model="screenStore.settings.imageWidth" :min="50" :max="940" size="small" />
        </div>
      </div>

      <div class="setting-item">
        <span class="setting-label">流量统计间隔</span>
        <div class="setting-control slider-control">
          <el-slider v-model="screenStore.settings.qpsInterval" :min="1" :max="60" size="small" />
        </div>
      </div>
    </div>
  </StatCard>
</template>

<script setup lang="ts">
import StatCard from '../stat-card/index.vue';
import useScreenstore from '@/store/modules/screen';
import usePanelStore from '@/store/modules/panel';

const screenStore = useScreenstore();
const panelStore = usePanelStore();

// 刷新设置写入后端配置文件，由后端按配置定时推送
const saveConfig = () => {
  panelStore.saveScreenConfig({
    autoRefresh: screenStore.settings.isAutoUpdated,
    interval: screenStore.settings.updateInterval,
  });
};
</script>

<style scoped lang="scss">
.setting-list {
  display: flex;
  flex-direction: column;
}

.setting-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 42px;
  padding: 6px 0;
  font-size: 12.5px;

  & + .setting-item {
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .setting-label {
    flex-shrink: 0;
    color: var(--el-text-color-regular);
  }

  .setting-control {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    min-width: 0;

    .unit {
      font-size: 12px;
      color: var(--el-text-color-regular);
    }
  }

  .slider-control {
    width: 55%;
    max-width: 180px;
  }
}
</style>