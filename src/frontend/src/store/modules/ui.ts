import { defineStore } from 'pinia';
import { reqGetUIConfig, reqSetUIConfig } from '@/api/ui';
import type { UILayout } from '@/api/ui';

const LAYOUTS: UILayout[] = ['micro', 'material', 'miuix'];

interface UIState {
  layout: UILayout;
  loaded: boolean;
}

const useUIStore = defineStore('UI', {
  state: (): UIState => ({
    layout: 'micro',
    loaded: false,
  }),
  actions: {
    /**
     * 将布局标记同步到根节点，供全局样式与布局组件使用
     */
    applyLayout() {
      const html = document.documentElement;
      html.dataset.uiLayout = this.layout;
      html.classList.toggle('material-you', this.layout === 'material');
      html.classList.toggle('miui-x', this.layout === 'miuix');
    },

    /**
     * 启动时从后端读取布局配置
     */
    async loadLayout() {
      try {
        const res = await reqGetUIConfig();
        const layout = res?.data?.layout;
        if (res?.code === 200 && layout && LAYOUTS.includes(layout)) {
          this.layout = layout;
        }
      } catch {
        // 后端不可用时保持默认布局，不阻塞页面渲染
      } finally {
        this.loaded = true;
        this.applyLayout();
      }
    },

    /**
     * 保存布局配置并立即应用
     * @param layout 目标布局
     */
    async setLayout(layout: UILayout) {
      if (!LAYOUTS.includes(layout)) {
        return Promise.reject(new Error('不支持的 UI 布局'));
      }

      const res = await reqSetUIConfig({ layout });
      if (res?.code !== 200) {
        return Promise.reject(new Error(res?.message || '保存失败'));
      }

      this.layout = layout;
      this.applyLayout();
      return Promise.resolve('ok');
    },
  },
});

export default useUIStore;
