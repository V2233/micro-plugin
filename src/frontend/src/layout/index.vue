<template>
  <div
    class="layout_container"
    :class="{
      'layout--material': uiStore.layout === 'material',
      'layout--miuix': uiStore.layout === 'miuix',
    }"
  >
    <!-- 左侧菜单 -->
    <div
      class="layout_slider"
      :class="{
        fold: layoutSettingStore.foldMode == 1 ? true : false,
        hidden: layoutSettingStore.foldMode == 0 ? true : false,
      }"
    >
      <Logo></Logo>
      <!-- 展示菜单 滚动组件 -->
      <el-scrollbar class="scrollbar">
        <!-- 菜单组件 -->
        <el-menu
          :collapse="layoutSettingStore.foldMode == 1 ? true : false"
          :default-active="$route.path"
          active-text-color="rgb(64, 158, 255)"
        >
          <Menu :menuList="useStore.menuRoutes"></Menu>
        </el-menu>
      </el-scrollbar>
    </div>
    <!-- 顶部导航 -->
    <div
      class="layout_tabbar"
      :class="{
        fold: layoutSettingStore.foldMode == 1 ? true : false,
        hidden: layoutSettingStore.foldMode == 0 ? true : false,
      }"
    >
      <!-- 顶部导航 -->
      <Tabbar></Tabbar>
    </div>
    <!-- 内容展示 -->
    <div
      class="layout_main"
      :class="{
        fold: layoutSettingStore.foldMode == 1 ? true : false,
        hidden: layoutSettingStore.foldMode == 0 ? true : false,
      }"
    >
      <Main></Main>
    </div>
  </div>
</template>

<script setup lang="ts">
import Logo from './logo/index.vue';
import Main from './main/index.vue';
import Menu from './menu/index.vue';
import Tabbar from './tabbar/index.vue';

import useLayoutSettingStore from '@/store/modules/setting';
import useUserStore from '@/store/modules/user';
import useUIStore from '@/store/modules/ui';
import usePanelStore from '@/store/modules/panel';
// import { computed } from 'vue'
// 获取路由对象
import { onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
let $route = useRoute();

let useStore = useUserStore();
let uiStore = useUIStore();
let panelStore = usePanelStore();

onMounted(() => {
  // 登录态下建立面板 WebSocket 连接
  if (useStore.token) panelStore.connect();
});

// 获取仓库配置

let layoutSettingStore = useLayoutSettingStore();
// console.log(useStore)
// let bgColor = computed(()=>{
//   console.log(document.documentElement.className)
//   return document.documentElement.className == 'dark'?'transparent':'rgb(159, 161, 155)'
// })
watch(
  () => layoutSettingStore.theme,
  (newTheme, oldTheme) => {
    if (!newTheme) return;
    let html = document.documentElement;
    if (newTheme == 'dark') {
      !html.classList.contains('dark') && html.classList.toggle('dark');
    } else {
      html.classList.contains('dark') && html.classList.toggle('dark');
    }
    newTheme !== oldTheme && localStorage.setItem('THEME', newTheme);
  },
  { immediate: true }
);

// 主题色持久化到当前浏览器
watch(
  () => layoutSettingStore.themeColor,
  color => {
    const html = document.documentElement;
    if (color) {
      html.style.setProperty('--el-color-primary', color);
      localStorage.setItem('THEME_COLOR', color);
    } else {
      html.style.removeProperty('--el-color-primary');
      localStorage.removeItem('THEME_COLOR');
    }
  },
  { immediate: true }
);
</script>

<script lang="ts">
export default {
  name: 'Layout',
};
</script>
<style scoped lang="scss">
@use '@/style/variable.scss' as *;

.layout_container {
  width: 100%;
  height: 100vh;

  .layout_slider {
    width: $base-menu-width;
    height: 100vh;
    // background: $base-menu-background;
    // color: rgb(2, 255, 15);

    transition: all 0.3s;

    border-radius: 0 $border-radius-medium $border-radius-medium 0;
    overflow: auto;
    box-shadow: $shadow-small;
    background: rgba(255, 255, 255, 0.5);
    backdrop-filter: none;
    border: none;

    .scrollbar {
      width: 100%;
      height: calc(100vh - 3 * $base-logo-title-fontSize);

      .el-menu {
        border-right: none;
      }
    }

    &.fold {
      width: $base-menu-min-width;
    }

    &.hidden {
      width: 0;
    }
  }

  .layout_tabbar {
    position: fixed;
    width: calc(100% - $base-menu-width);
    height: $base-tabbar-height;
    top: 0;
    left: $base-menu-width;
    transition: all 0.3s;

    border-radius: 0 0 $border-radius-medium 0;
    box-shadow: $shadow-small;
    background: rgba(255, 255, 255, 0.5); /* 控件透明度50% */
    backdrop-filter: none !important;

    &.fold {
      width: calc(100vw - $base-menu-min-width);
      left: $base-menu-min-width;
    }

    &.hidden {
      width: 100vw;
      left: 0;
    }
  }

  .layout_main {
    position: absolute;
    width: calc(100% - $base-menu-width);
    height: calc(100vh - $base-tabbar-height);
    // background: rgb(159, 161, 155);
    left: $base-menu-width;
    top: $base-tabbar-height;
    padding: 20px;
    overflow: auto;
    transition: all 0.3s;

    &.fold {
      width: calc(100vw - $base-menu-min-width);
      left: $base-menu-min-width;
    }

    &.hidden {
      width: 100vw;
      left: 0;
    }
  }
}

// Material You 布局：更宽的导航抽屉 + 顶部应用栏
.layout_container.layout--material {
  background: var(--md-surface, #fef7ff);

  .layout_slider {
    width: 232px;
    height: 100vh;
    border-radius: 0 28px 28px 0;
    background: var(--md-surface-container, #f3edf7) !important;
    box-shadow: none !important;
    border: none !important;

    .scrollbar {
      height: calc(100vh - 64px);
    }

    &.fold {
      width: 80px;
    }

    &.hidden {
      width: 0;
    }
  }

  .layout_tabbar {
    left: 232px;
    width: calc(100% - 232px);
    height: 64px;
    background: var(--md-surface, #fef7ff) !important;
    border-radius: 0;
    box-shadow: none !important;
    border-bottom: 1px solid var(--md-outline-variant, #cac4d0);

    &.fold {
      left: 80px;
      width: calc(100vw - 80px);
    }

    &.hidden {
      left: 0;
      width: 100vw;
    }
  }

  .layout_main {
    left: 232px;
    top: 64px;
    width: calc(100% - 232px);
    height: calc(100vh - 64px);
    padding: 24px !important;
    background: var(--md-surface, #fef7ff) !important;

    &.fold {
      left: 80px;
      width: calc(100vw - 80px);
    }

    &.hidden {
      left: 0;
      width: 100vw;
    }
  }
}

// MiuiX 布局：悬浮圆角侧栏 + 独立顶栏
.layout_container.layout--miuix {
  background: var(--miui-bg, #f2f3f5);

  .layout_slider {
    position: fixed;
    top: 12px;
    left: 12px;
    bottom: 12px;
    width: 236px;
    height: auto;
    overflow: hidden;
    border: 1px solid var(--miui-line, rgba(0, 0, 0, 0.06));
    border-radius: 22px;
    background: var(--miui-surface, #fff) !important;
    box-shadow: var(--miui-shadow, 0 6px 24px rgba(0, 0, 0, 0.06)) !important;

    .scrollbar {
      height: calc(100vh - 88px);
    }

    &.fold {
      width: 76px;
    }

    &.hidden {
      width: 0;
      border: none;
      box-shadow: none !important;
    }
  }

  .layout_tabbar {
    top: 12px;
    left: 260px;
    width: calc(100% - 272px);
    height: 60px;
    overflow: hidden;
    border: 1px solid var(--miui-line, rgba(0, 0, 0, 0.06));
    border-radius: 18px;
    background: var(--miui-surface, #fff) !important;
    box-shadow: var(--miui-shadow, 0 6px 24px rgba(0, 0, 0, 0.06)) !important;

    &.fold {
      left: 100px;
      width: calc(100vw - 112px);
    }

    &.hidden {
      left: 12px;
      width: calc(100vw - 24px);
    }
  }

  .layout_main {
    left: 260px;
    top: 84px;
    width: calc(100% - 272px);
    height: calc(100vh - 96px);
    padding: 0 !important;
    background: transparent !important;

    &.fold {
      left: 100px;
      width: calc(100vw - 112px);
    }

    &.hidden {
      left: 12px;
      width: calc(100vw - 24px);
    }
  }
}

@media (orientation: portrait) {
  .layout_container.layout--miuix {
    .layout_slider {
      top: 8px;
      left: 8px;
      bottom: 8px;
      width: 206px;
      border-radius: 18px;

      &.fold {
        width: 68px;
      }
    }

    .layout_tabbar {
      top: 8px;
      left: 222px;
      width: calc(100vw - 230px);
      height: 56px;
      border-radius: 16px;

      &.fold {
        left: 84px;
        width: calc(100vw - 92px);
      }

      &.hidden {
        left: 8px;
        width: calc(100vw - 16px);
      }
    }

    .layout_main {
      left: 222px;
      top: 72px;
      width: calc(100vw - 230px);
      height: calc(100vh - 80px);

      &.fold {
        left: 84px;
        width: calc(100vw - 92px);
      }

      &.hidden {
        left: 8px;
        width: calc(100vw - 16px);
      }
    }
  }
}

@media (orientation: portrait) {
  .layout_container.layout--material {
    .layout_slider {
      width: 208px;

      &.fold {
        width: 72px;
      }
    }

    .layout_tabbar {
      left: 208px;
      width: calc(100vw - 208px);

      &.fold {
        left: 72px;
        width: calc(100vw - 72px);
      }
    }

    .layout_main {
      left: 208px;
      width: calc(100vw - 208px);
      padding: 14px !important;

      &.fold {
        left: 72px;
        width: calc(100vw - 72px);
      }
    }
  }
}

@media (orientation: portrait) {
  $base-menu-min-width: 40px;

  .layout_container {
    .layout_slider {
      width: $base-menu-width;

      &.fold {
        width: $base-menu-min-width;
      }
    }

    .layout_tabbar {
      &.fold {
        width: calc(100vw - $base-menu-min-width);
        left: $base-menu-min-width;
      }
    }

    .layout_main {
      &.fold {
        width: calc(100vw - $base-menu-min-width);
        left: $base-menu-min-width;
      }
    }
  }
}
</style>
