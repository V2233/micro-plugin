<template>
  <el-button
    type="primary"
    size="small"
    :icon="layoutSettingStore.globalTerminal.visible ? 'Platform' : 'Monitor'"
    circle
    @click="toggleTerminal"
  ></el-button>
  <el-button type="primary" size="small" icon="Refresh" circle @click="updateRefresh"></el-button>
  <el-button type="primary" size="small" icon="FullScreen" circle @click="fullScreen"></el-button>

  <el-button
    type="primary"
    size="small"
    icon="SwitchButton"
    circle
    title="重启服务"
    @click="restartVisible = true"
  ></el-button>

  <img
    class="avatar"
    :src="
      userStore.avatar
        ? userStore.avatar
        : `https://q1.qlogo.cn/g?b=qq&s=0&nk=${userStore.masterQQ}`
    "
  />

  <el-dropdown>
    <span class="el-dropdown-link">
      {{ userStore.username }}
      <el-icon class="el-icon--right">
        <arrow-down />
      </el-icon>
    </span>
    <template #dropdown>
      <el-dropdown-menu :style="{ maxHeight: '200px' }">
        <el-dropdown-item @click="logOut">退出登录</el-dropdown-item>
        <div v-for="(item, index) in Object.keys(userStore.tokens)" :key="index">
          <el-dropdown-item
            v-if="userStore.tokens && item !== userStore.token"
            @click="checkAccout(item)"
          >
            {{ userStore.tokens[item]?.username }}
            <el-icon
              class="el-icon-close"
              style="margin-left: 5px; align-self: center"
              @click="deleteToken(item)"
            >
              <Close />
            </el-icon>
          </el-dropdown-item>
        </div>
      </el-dropdown-menu>
    </template>
  </el-dropdown>

  <el-dialog
    v-model="restartVisible"
    title="重启服务"
    width="420px"
    append-to-body
    :close-on-click-modal="!restarting"
    :close-on-press-escape="!restarting"
  >
    <div class="restart-tip">请选择要重启的服务</div>

    <div class="restart-list">
      <button
        type="button"
        class="restart-item"
        :disabled="restarting"
        @click="handleRestart('panel')"
      >
        <el-icon class="restart-icon"><Monitor /></el-icon>
        <span class="restart-info">
          <span class="restart-name">重启面板服务</span>
          <span class="restart-desc">仅重启 WebUI 服务，Bot 与消息收发不受影响</span>
        </span>
      </button>

      <button
        type="button"
        class="restart-item is-danger"
        :disabled="restarting"
        @click="handleRestart('bot')"
      >
        <el-icon class="restart-icon"><RefreshRight /></el-icon>
        <span class="restart-info">
          <span class="restart-name">重启 Bot</span>
          <span class="restart-desc">重启整个 Yunzai 进程，面板会短暂断开并自动重连</span>
        </span>
      </button>
    </div>

    <template #footer>
      <el-button :disabled="restarting" @click="restartVisible = false">取消</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import useLayoutSettingStore from '@/store/modules/setting';
import useUserStore from '@/store/modules/user';
import usePanelStore from '@/store/modules/panel';
import { reqRestartServer } from '@/api/user';
import { ElMessage } from 'element-plus';
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

let $router = useRouter();
let $route = useRoute();

let layoutSettingStore = useLayoutSettingStore();
let userStore = useUserStore();
let panelStore = usePanelStore();

const restartVisible = ref(false);
const restarting = ref(false);

const handleRestart = async (target: 'panel' | 'bot') => {
  if (restarting.value) return;
  restarting.value = true;

  try {
    const res: any = await reqRestartServer(target);
    if (res.code !== 200) {
      ElMessage.error(res.message || '重启失败');
      restarting.value = false;
      return;
    }

    restartVisible.value = false;
    ElMessage.success(
      target === 'panel' ? '面板服务正在重启，请稍候...' : 'Bot 正在重启，面板恢复后会自动重连'
    );

    // 重启过程中保留按钮禁用状态，避免重复触发
    setTimeout(() => {
      restarting.value = false;
    }, 5000);
  } catch {
    ElMessage.error('重启请求失败');
    restarting.value = false;
  }
};

const updateRefresh = () => {
  layoutSettingStore.refresh = !layoutSettingStore.refresh;
};

const toggleTerminal = () => {
  layoutSettingStore.globalTerminal.visible = !layoutSettingStore.globalTerminal.visible;
};

const fullScreen = () => {
  // 判断是否全屏
  let full = document.fullscreenElement;
  if (!full) {
    // 开启全屏
    document.documentElement.requestFullscreen();
  } else {
    document.exitFullscreen();
  }
};

const logOut = async () => {
  // 先断开面板 WebSocket 连接
  panelStore.disconnect();
  // 清空token
  await userStore.logOut();
  // 跳转登录页
  $router.push({
    path: '/login',
    query: {
      redirect: $route.path,
    },
  });
};

// 切换账户
const checkAccout = (token: string) => {
  localStorage.setItem('TOKEN', String(token));
  window.location.reload();
};

const deleteToken = (token: string) => {
  delete userStore.tokens[token];
  localStorage.setItem('HISTORY_TOKENS', JSON.stringify(userStore.tokens));
};
</script>

<script lang="ts">
export default {
  name: 'Setting',
};
</script>

<style scoped lang="scss">
.avatar {
  width: 24px;
  height: 24px;
  margin: 0 10px;
  border-radius: 50%;
}

.el-icon-close {
  border-radius: 50%;
}

.el-icon-close:hover {
  background-color: green;
}

.restart-tip {
  margin-bottom: 14px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.restart-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.restart-item {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 14px 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
  background-color: var(--el-bg-color);
  color: var(--el-text-color-primary);
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.2s,
    background-color 0.2s;

  &:hover:not(:disabled) {
    border-color: var(--el-color-primary);
    background-color: var(--el-color-primary-light-9);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  &.is-danger:hover:not(:disabled) {
    border-color: var(--el-color-danger);
    background-color: var(--el-color-danger-light-9);
  }

  .restart-icon {
    flex-shrink: 0;
    font-size: 22px;
    color: var(--el-color-primary);
  }

  &.is-danger .restart-icon {
    color: var(--el-color-danger);
  }

  .restart-info {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .restart-name {
    font-size: 14px;
    font-weight: 600;
  }

  .restart-desc {
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }
}

:global(html.material-you) .restart-item {
  border-radius: 16px;
}
</style>
