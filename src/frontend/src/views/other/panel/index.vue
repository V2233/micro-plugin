<template>
  <div class="panel-settings">
    <div class="page-header">
      <div>
        <div class="page-title">面板设置</div>
        <div class="page-subtitle">调整控制台的外观与布局，修改后立即生效</div>
      </div>
      <el-tag effect="plain">{{ currentLayoutName }}</el-tag>
    </div>

    <el-card class="setting-card">
      <div class="section-title">界面布局</div>

      <div class="layout-preview">
        <button
          type="button"
          class="preview-item"
          :class="{ active: selectedLayout === 'micro' }"
          :disabled="saving"
          @click="handleLayoutChange('micro')"
        >
          <div class="mock mock-micro">
            <i class="mock-side"></i>
            <i class="mock-top"></i>
            <i class="mock-content"></i>
          </div>
          <div class="preview-name">Micro UI</div>
          <div class="preview-desc">经典侧边栏与半透明卡片</div>
        </button>

        <button
          type="button"
          class="preview-item"
          :class="{ active: selectedLayout === 'material' }"
          :disabled="saving"
          @click="handleLayoutChange('material')"
        >
          <div class="mock mock-material">
            <i class="mock-side"></i>
            <i class="mock-top"></i>
            <i class="mock-content"></i>
          </div>
          <div class="preview-name">Material You</div>
          <div class="preview-desc">Material 3 导航抽屉与色调表面</div>
        </button>

        <button
          type="button"
          class="preview-item"
          :class="{ active: selectedLayout === 'miuix' }"
          :disabled="saving"
          @click="handleLayoutChange('miuix')"
        >
          <div class="mock mock-miuix">
            <i class="mock-side"></i>
            <i class="mock-top"></i>
            <i class="mock-content"></i>
          </div>
          <div class="preview-name">MiuiX</div>
          <div class="preview-desc">悬浮圆角侧栏与 MIUI 风格卡片</div>
        </button>
      </div>

      <el-divider />

      <div class="section-title">主题设置</div>

      <div class="setting-row">
        <div class="setting-meta">
          <div class="setting-label">主题颜色</div>
          <div class="setting-desc">用于按钮、选中态等强调色，保存在当前浏览器</div>
        </div>
        <div class="theme-color-control">
          <el-color-picker
            v-model="themeColor"
            show-alpha
            :predefine="predefineColors"
            @change="handleColorChange"
          />
          <el-button text :disabled="!layoutSettingStore.themeColor" @click="resetColor">
            恢复默认
          </el-button>
        </div>
      </div>

      <div class="setting-row">
        <div class="setting-meta">
          <div class="setting-label">暗黑模式</div>
          <div class="setting-desc">切换浅色 / 深色外观，设置会保存在当前浏览器</div>
        </div>
        <el-switch
          v-model="isDark"
          inline-prompt
          active-icon="MoonNight"
          inactive-icon="Sunny"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { ElMessage } from 'element-plus';
import useUIStore from '@/store/modules/ui';
import useLayoutSettingStore from '@/store/modules/setting';
import type { UILayout } from '@/api/ui';

const uiStore = useUIStore();
const layoutSettingStore = useLayoutSettingStore();

const layoutNames: Record<UILayout, string> = {
  micro: 'Micro UI',
  material: 'Material You',
  miuix: 'MiuiX',
};

const selectedLayout = ref<UILayout>(uiStore.layout);
const saving = ref(false);

const currentLayoutName = computed(() => layoutNames[selectedLayout.value]);

/**
 * 切换布局：写入后端配置后立即应用
 * @param value 目标布局
 */
const handleLayoutChange = async (value: UILayout) => {
  const previous = uiStore.layout;

  if (value === previous) return;

  try {
    saving.value = true;
    selectedLayout.value = value;
    await uiStore.setLayout(value);
    ElMessage.success(`已切换为 ${layoutNames[value]}`);
  } catch (err: any) {
    selectedLayout.value = previous;
    ElMessage.error(err?.message || '保存失败，请重试');
  } finally {
    saving.value = false;
  }
};

const predefineColors = [
  '#6750A4',
  '#409EFF',
  '#1E88E5',
  '#00BFA5',
  '#43A047',
  '#FB8C00',
  '#E53935',
  '#D81B60',
];

const getDefaultColor = () => {
  const color = getComputedStyle(document.documentElement)
    .getPropertyValue('--el-color-primary')
    .trim();
  return color || '#409EFF';
};

const themeColor = ref(layoutSettingStore.themeColor || getDefaultColor());

/**
 * 修改主题色
 * @param value 颜色值
 */
const handleColorChange = (value: string | null) => {
  layoutSettingStore.themeColor = value || '';
};

const resetColor = () => {
  themeColor.value = '';
  layoutSettingStore.themeColor = '';
};

const isDark = computed({
  get: () => layoutSettingStore.theme === 'dark',
  set: (value: boolean) => {
    layoutSettingStore.theme = value ? 'dark' : 'light';
  },
});
</script>

<script lang="ts">
export default {
  name: 'Panel',
};
</script>

<style scoped lang="scss">
.panel-settings {
  width: 100%;
  box-sizing: border-box;
}

.setting-card {
  width: 100%;
  box-sizing: border-box;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 16px;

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
}

.section-title {
  margin: 22px 0 12px;
  font-size: 15px;
  font-weight: 600;
}

.setting-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
  padding: 14px 0;

  & + .setting-row {
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .setting-meta {
    flex: 1 1 240px;
    min-width: 0;
  }

  .setting-label {
    font-size: 14px;
    font-weight: 500;
  }

  .setting-desc {
    margin-top: 4px;
    font-size: 12.5px;
    line-height: 1.6;
    color: var(--el-text-color-regular);
  }
}

.theme-color-control {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.layout-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 6px;
}

.preview-item {
  flex: 1 1 200px;
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 16px;
  background: var(--el-fill-color-lighter);
  color: var(--el-text-color-primary);
  font: inherit;
  text-align: left;
  appearance: none;
  cursor: pointer;
  transition: all 0.25s ease;

  &:hover:not(:disabled) {
    border-color: var(--el-color-primary-light-5);
    transform: translateY(-2px);
  }

  &:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 2px;
  }

  &:disabled {
    cursor: wait;
    opacity: 0.7;
  }

  &.active {
    border-color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    box-shadow: 0 0 0 1px var(--el-color-primary) inset;
  }

  .preview-name {
    margin-top: 10px;
    font-size: 13.5px;
    font-weight: 600;
  }

  .preview-desc {
    margin-top: 2px;
    font-size: 12px;
    color: var(--el-text-color-regular);
  }
}

.mock {
  position: relative;
  height: 76px;
  overflow: hidden;
  border-radius: 10px;
  background: var(--el-bg-color);

  i {
    position: absolute;
    display: block;
  }

  .mock-side {
    left: 0;
    top: 0;
    bottom: 0;
    width: 28%;
    border-radius: 10px 0 0 10px;
    background: rgba(64, 158, 255, 0.16);
  }

  .mock-top {
    left: 28%;
    top: 0;
    right: 0;
    height: 22%;
    background: var(--el-fill-color-light);
  }

  .mock-content {
    left: 32%;
    top: 30%;
    right: 6%;
    bottom: 12%;
    border: 1px dashed var(--el-border-color);
    border-radius: 6px;
    background: var(--el-fill-color-lighter);
  }
}

.mock-material {
  .mock-side {
    left: 4px;
    top: 4px;
    bottom: 4px;
    width: 24%;
    border-radius: 8px;
    background: rgba(103, 80, 164, 0.18);
  }

  .mock-top {
    left: 31%;
    top: 4px;
    right: 4px;
    height: 20%;
    border-radius: 8px;
  }

  .mock-content {
    left: 31%;
    top: 30%;
    right: 4px;
    bottom: 4px;
    border: none;
    border-radius: 8px;
    background: var(--el-fill-color-light);
  }
}

.mock-miuix {
  .mock-side {
    left: 4px;
    top: 4px;
    bottom: 4px;
    width: 25%;
    border-radius: 7px;
    background: var(--el-bg-color);
    box-shadow: 0 1px 6px rgba(0, 0, 0, 0.08);
  }

  .mock-top {
    left: 31%;
    top: 4px;
    right: 4px;
    height: 20%;
    border-radius: 7px;
    background: var(--el-bg-color);
    box-shadow: 0 1px 6px rgba(0, 0, 0, 0.08);
  }

  .mock-content {
    left: 31%;
    top: 30%;
    right: 4px;
    bottom: 4px;
    border: none;
    border-radius: 7px;
    background: var(--el-bg-color);
    box-shadow: 0 1px 6px rgba(0, 0, 0, 0.08);
  }
}

@media (max-width: 560px) {
  .setting-row {
    align-items: flex-start;
  }
}
</style>