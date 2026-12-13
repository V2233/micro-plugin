import { defineStore } from 'pinia';
import { ElMessage } from 'element-plus';
import { reqGetScreenConfig, reqSetScreenConfig } from '@/api/screen';
import type { OnlineDevice, ScreenConfig } from '@/api/screen/type';
import { reqDevices, reqKickDevice } from '@/api/user';
import useUserStore from './user';
import useScreenstore from './screen';
import { REMOVE_TOKEN } from '@/utils/token';
import router from '@/router';

interface PanelState {
  connected: boolean;
  clientId: string;
  statusData: any;
  statusUpdatedAt: number;
  refreshing: boolean;
  screenConfig: ScreenConfig;
  devices: OnlineDevice[];
  loggingOut: boolean;
  logsData: any;
  logsUpdatedAt: number;
  logsSeq: number;
  logsRefreshing: boolean;
}

interface LogSubscription {
  id: string;
  size: number;
  interval: number;
  requestId: number;
}

let socket: WebSocket | null = null;
let reconnectTimer: number | null = null;
let heartbeatTimer: number | null = null;
let refreshTimer: number | null = null;
let logSubscription: LogSubscription | null = null;
let logRequestSeq = 0;
let panelReady = false;
let manualClose = false;

const usePanelStore = defineStore('Panel', {
  state: (): PanelState => ({
    connected: false,
    clientId: '',
    statusData: {},
    statusUpdatedAt: 0,
    refreshing: false,
    screenConfig: {
      autoRefresh: false,
      interval: 10,
    },
    devices: [],
    loggingOut: false,
    logsData: null,
    logsUpdatedAt: 0,
    logsSeq: 0,
    logsRefreshing: false,
  }),

  actions: {
    /**
     * 建立面板 WebSocket 连接（登录成功后调用）
     */
    connect() {
      const userStore = useUserStore();
      if (!userStore.token) return;
      if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        return;
      }

      manualClose = false;
      this.loggingOut = false;
      panelReady = false;
      if (reconnectTimer) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }

      socket = new WebSocket(this.buildWsUrl(userStore.token));

      socket.onopen = () => {
        this.connected = true;
        this.startHeartbeat();
      };

      socket.onmessage = event => {
        let msg: any;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }
        this.handleMessage(msg);
      };

      socket.onerror = () => {
        this.connected = false;
      };

      socket.onclose = event => {
        this.connected = false;
        this.clientId = '';
        panelReady = false;
        this.stopHeartbeat();

        if (manualClose) return;

        // 后端主动要求下线：token 过期 / 被踢 / 已退出
        if (event.code === 4001 || event.code === 4002 || event.code === 4003) {
          this.forceLogout(event.reason || 'token_expired');
          return;
        }

        this.scheduleReconnect();
      };
    },

    /**
     * 断开连接（退出登录时调用）
     */
    disconnect() {
      manualClose = true;
      this.connected = false;
      this.clientId = '';
      panelReady = false;
      this.logsData = null;
      this.logsUpdatedAt = 0;
      this.logsRefreshing = false;
      logSubscription = null;
      logRequestSeq = 0;
      this.stopHeartbeat();
      this.clearRefreshTimer();

      if (reconnectTimer) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }

      if (socket) {
        socket.onopen = null;
        socket.onmessage = null;
        socket.onerror = null;
        socket.onclose = null;
        try {
          socket.close(1000, 'logout');
        } catch {
          // ignore
        }
        socket = null;
      }
    },

    buildWsUrl(token: string) {
      const userStore = useUserStore();
      const secure = window.location.protocol === 'https:';
      const protocol = secure ? 'wss:' : 'ws:';

      // 开发模式前端由 Vite 提供，WebSocket 直连后端端口
      const port = import.meta.env.DEV
        ? userStore.originPort || 23306
        : window.location.port;

      const authority = port ? `${window.location.hostname}:${port}` : window.location.hostname;
      return `${protocol}//${authority}/micro/webui/panel?token=${encodeURIComponent(token)}`;
    },

    handleMessage(msg: any) {
      switch (msg?.type) {
        case 'hello':
          this.clientId = msg.data?.clientId || '';
          if (msg.data?.devices) this.devices = msg.data.devices;
          if (msg.data?.screen) this.applyScreenConfig(msg.data.screen);
          // hello 表示鉴权完成、消息监听已就绪，此时恢复日志订阅
          panelReady = true;
          this.sendLogsSubscribe();
          break;
        case 'status':
          this.statusData = msg.data || {};
          this.statusUpdatedAt = msg.timestamp || Date.now();
          this.refreshing = false;
          this.clearRefreshTimer();
          break;
        case 'devices':
          this.devices = Array.isArray(msg.data) ? msg.data : [];
          break;
        case 'screen:config':
          this.applyScreenConfig(msg.data);
          break;
        case 'logs': {
          // 切换文件/行数时旧订阅的响应可能后到，按 requestId 丢弃
          if (!logSubscription) break;
          const requestId = Number(msg.data?.requestId) || 0;
          if (requestId && requestId !== logSubscription.requestId) break;
          this.logsData = msg.data || null;
          this.logsUpdatedAt = Number(msg.timestamp) || Date.now();
          this.logsSeq += 1;
          this.logsRefreshing = false;
          break;
        }
        case 'logs:error':
          this.logsRefreshing = false;
          break;
        case 'logout':
          this.forceLogout(msg.reason || 'token_expired');
          break;
        case 'pong':
          break;
      }
    },

    /**
     * 应用后端下发的状态刷新配置
     */
    applyScreenConfig(config: Partial<ScreenConfig>) {
      if (!config) return;
      const next: ScreenConfig = {
        autoRefresh: config.autoRefresh === true,
        interval: Number(config.interval) > 0 ? Number(config.interval) : 10,
      };
      this.screenConfig = next;

      const screenStore = useScreenstore();
      screenStore.settings.isAutoUpdated = next.autoRefresh;
      screenStore.settings.updateInterval = next.interval;
    },

    /**
     * 从后端读取状态刷新配置
     */
    async loadScreenConfig() {
      try {
        const res: any = await reqGetScreenConfig();
        if (res.code === 200) this.applyScreenConfig(res.data);
      } catch {
        // ignore
      }
    },

    /**
     * 保存状态刷新配置到后端配置文件
     */
    async saveScreenConfig(patch: Partial<ScreenConfig>) {
      const next = {
        autoRefresh: patch.autoRefresh ?? this.screenConfig.autoRefresh,
        interval: patch.interval ?? this.screenConfig.interval,
      };
      this.applyScreenConfig(next);

      try {
        const res: any = await reqSetScreenConfig(next);
        if (res.code !== 200) {
          ElMessage.error(res.message || '保存失败');
          return;
        }
        this.applyScreenConfig(res.data);
      } catch {
        ElMessage.error('保存状态设置失败');
      }
    },

    /**
     * 请求立即刷新一次系统状态
     */
    requestStatus() {
      this.refreshing = true;
      this.clearRefreshTimer();
      refreshTimer = window.setTimeout(() => {
        this.refreshing = false;
      }, 10000);

      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'status:refresh' }));
      } else {
        this.connect();
      }
    },

    /**
     * 订阅日志推送
     * interval 为 0 时只在订阅和手动刷新时下发
     */
    subscribeLogs(options: { id?: string; size?: number; interval?: number } = {}) {
      const id = String(options.id ?? logSubscription?.id ?? '0');
      const size = Math.max(
        20,
        Math.min(1000, Number(options.size ?? logSubscription?.size ?? 200))
      );
      const interval = Math.max(
        0,
        Math.min(60, Number(options.interval ?? logSubscription?.interval ?? 3))
      );

      logSubscription = { id, size, interval, requestId: ++logRequestSeq };
      this.logsRefreshing = true;
      this.sendLogsSubscribe();

      if (!socket || socket.readyState === WebSocket.CLOSED) this.connect();
    },

    /**
     * 取消日志订阅
     */
    unsubscribeLogs() {
      logSubscription = null;
      this.logsData = null;
      this.logsUpdatedAt = 0;
      this.logsRefreshing = false;

      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'logs:unsubscribe' }));
      }
    },

    /**
     * 立即请求一次日志
     */
    requestLogs() {
      this.logsRefreshing = true;
      if (socket && socket.readyState === WebSocket.OPEN && panelReady) {
        socket.send(JSON.stringify({ type: 'logs:refresh' }));
      } else {
        this.sendLogsSubscribe();
        if (!socket || socket.readyState === WebSocket.CLOSED) this.connect();
      }
    },

    /**
     * 发送当前日志订阅配置
     */
    sendLogsSubscribe() {
      if (!logSubscription || !panelReady) return;
      if (!socket || socket.readyState !== WebSocket.OPEN) return;
      socket.send(
        JSON.stringify({
          type: 'logs:subscribe',
          data: logSubscription,
        })
      );
    },

    /**
     * 通过 ws 请求在线设备列表
     */
    requestDevices() {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'devices:refresh' }));
      } else {
        this.fetchDevices();
      }
    },

    /**
     * 通过 HTTP 获取在线设备列表
     */
    async fetchDevices() {
      try {
        const res: any = await reqDevices();
        if (res.code === 200) this.devices = res.data || [];
      } catch {
        // ignore
      }
    },

    /**
     * 强制指定设备下线
     */
    async kickDevice(clientId: string) {
      try {
        const res: any = await reqKickDevice(clientId);
        if (res.code === 200) {
          this.devices = this.devices.filter(item => item.id !== clientId);
          ElMessage.success('已下线');
        } else {
          ElMessage.error(res.message || '下线失败');
        }
      } catch {
        ElMessage.error('下线失败');
      }
    },

    scheduleReconnect() {
      if (reconnectTimer) return;
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        this.connect();
      }, 3000);
    },

    startHeartbeat() {
      this.stopHeartbeat();
      heartbeatTimer = window.setInterval(() => {
        if (socket && socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'ping' }));
        }
      }, 25000);
    },

    stopHeartbeat() {
      if (heartbeatTimer) {
        window.clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
    },

    clearRefreshTimer() {
      if (refreshTimer) {
        window.clearTimeout(refreshTimer);
        refreshTimer = null;
      }
    },

    /**
     * 后端要求下线 / token 过期 / 被踢
     */
    forceLogout(reason: string) {
      if (this.loggingOut) return;
      this.loggingOut = true;
      this.disconnect();

      const userStore = useUserStore();
      userStore.token = '';
      userStore.username = '';
      userStore.avatar = '';
      userStore.masterQQ = 0;
      REMOVE_TOKEN();

      const current = router.currentRoute.value;
      if (current.path !== '/login') {
        ElMessage.warning(
          reason === 'kicked' ? '您已被管理员强制下线' : '登录已过期，请重新登录'
        );
        router.replace({
          path: '/login',
          query: { redirect: current.fullPath },
        });
      }
    },
  },
});

export default usePanelStore;