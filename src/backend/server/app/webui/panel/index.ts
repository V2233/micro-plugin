import { randomUUID } from 'node:crypto';
import { IncomingMessage } from 'node:http';
import jwt from 'jsonwebtoken';
import { WebSocket } from 'ws';
import { getSystemStatus } from '../../../controller/status/index.js';
import { getLogsPayload } from '../../../controller/logger/index.js';
import { readScreenConfig, ScreenConfig } from '../../../controller/screen/config.js';
import { readServerConfig, revokeToken, verifyToken } from '../../../utils/auth.js';

interface LogSubscription {
  id: string;
  size: number;
  interval: number;
  requestId: number;
  lastPushAt: number;
}

interface PanelClient {
  id: string;
  ws: WebSocket;
  token: string;
  skey: string;
  username: string;
  ip: string;
  userAgent: string;
  device: string;
  browser: string;
  os: string;
  connectedAt: number;
  logs?: LogSubscription;
}

export interface OnlineDevice {
  id: string;
  username: string;
  device: string;
  browser: string;
  os: string;
  ip: string;
  connectedAt: number;
}

const HEARTBEAT_TICK = 500;
const TOKEN_CHECK_INTERVAL = 10 * 1000;
const LOG_SIZE_MIN = 20;
const LOG_SIZE_MAX = 1000;
const LOG_INTERVAL_MAX = 60;

class PanelManager {
  private clients = new Map<string, PanelClient>();
  private timer: NodeJS.Timeout | null = null;
  private lastTokenCheck = 0;
  private lastPushAt = 0;
  private pushing = false;
  private statusCache: { data: any; at: number } | null = null;
  private statusPromise: Promise<any> | null = null;

  /**
   * 建立面板 WebSocket 连接
   */
  async attach(ws: WebSocket, req: IncomingMessage) {
    const token = this.getTokenFromRequest(req);
    const auth = await verifyToken(token);

    if (!auth.ok) {
      this.sendRaw(ws, {
        type: 'logout',
        reason: auth.reason === 'expired' ? 'token_expired' : 'token_invalid',
      });
      ws.close(4001, auth.reason === 'expired' ? 'token_expired' : 'token_invalid');
      return;
    }

    const id = randomUUID();
    const userAgent = String(req.headers['user-agent'] || '');
    const { browser, os } = this.parseUserAgent(userAgent);

    const client: PanelClient = {
      id,
      ws,
      token,
      skey: auth.skey as string,
      username: auth.payload?.username || '',
      ip: this.getIp(req),
      userAgent,
      browser,
      os,
      device: `${browser} · ${os}`,
      connectedAt: Date.now(),
    };

    this.clients.set(id, client);
    this.ensureTimer();

    ws.on('message', raw => {
      this.onMessage(client, raw).catch(err => {
        logger.error('[micro-webui][panel] 处理消息失败:', err);
      });
    });
    ws.on('close', () => this.remove(id));
    ws.on('error', () => this.remove(id));

    this.send(client, {
      type: 'hello',
      data: {
        clientId: id,
        screen: readScreenConfig(),
        devices: this.getOnlineDevices(),
      },
    });

    // 建立连接后立即下发一次状态
    this.sendStatus(client, true).catch(err => {
      logger.error('[micro-webui][panel] 下发状态失败:', err);
    });

    this.broadcastDevices();
  }

  /**
   * 处理前端消息
   */
  private async onMessage(client: PanelClient, raw: WebSocket.RawData) {
    let msg: any;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    switch (msg?.type) {
      case 'status:refresh':
      case 'refresh':
        await this.sendStatus(client, true);
        break;
      case 'devices:refresh':
        this.send(client, { type: 'devices', data: this.getOnlineDevices() });
        break;
      case 'screen:get':
        this.send(client, { type: 'screen:config', data: readScreenConfig() });
        break;
      case 'logs:subscribe': {
        const data = msg.data || {};
        client.logs = {
          id: String(data.id ?? '0'),
          size: Math.max(
            LOG_SIZE_MIN,
            Math.min(LOG_SIZE_MAX, Number(data.size) || 200)
          ),
          interval: Math.max(
            0,
            Math.min(LOG_INTERVAL_MAX, Number(data.interval ?? 3))
          ),
          requestId: Number(data.requestId) || 0,
          lastPushAt: 0,
        };
        this.pushLogs(client, true);
        break;
      }
      case 'logs:refresh':
        this.pushLogs(client, true);
        break;
      case 'logs:unsubscribe':
        delete client.logs;
        break;
      case 'ping':
        this.send(client, { type: 'pong', timestamp: Date.now() });
        break;
    }
  }

  /**
   * 下发一次系统状态
   */
  private async sendStatus(client: PanelClient, force = false) {
    const data = await this.getStatus(force);
    this.send(client, { type: 'status', data, timestamp: Date.now() });
  }

  /**
   * 下发一次日志（只发给订阅了日志的客户端）
   */
  private pushLogs(client: PanelClient, force = false) {
    const sub = client.logs;
    if (!sub) return;

    if (!force && sub.interval <= 0) return;
    if (!force && Date.now() - sub.lastPushAt < sub.interval * 1000) return;
    sub.lastPushAt = Date.now();

    try {
      const data = getLogsPayload(sub.id, 0, sub.size, true);
      this.send(client, {
        type: 'logs',
        data: { ...data, requestId: sub.requestId },
        timestamp: Date.now(),
      });
    } catch (err) {
      logger.error('[micro-webui][panel] 下发日志失败:', err);
      this.send(client, {
        type: 'logs:error',
        message: '读取日志失败',
        data: { requestId: sub.requestId },
        timestamp: Date.now(),
      });
    }
  }

  /**
   * 获取系统状态（1 秒内复用缓存，避免多客户端重复采集）
   */
  private async getStatus(force = false) {
    if (!force && this.statusCache && Date.now() - this.statusCache.at < 1000) {
      return this.statusCache.data;
    }

    if (this.statusPromise) return this.statusPromise;

    this.statusPromise = getSystemStatus()
      .then(data => {
        this.statusCache = { data, at: Date.now() };
        return data;
      })
      .finally(() => {
        this.statusPromise = null;
      });

    return this.statusPromise;
  }

  /**
   * 按前端配置定时推送
   */
  private ensureTimer() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.tick().catch(err => {
        logger.error('[micro-webui][panel] 定时推送失败:', err);
      });
    }, HEARTBEAT_TICK);
    this.timer.unref?.();
  }

  private async tick() {
    if (this.clients.size === 0) {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      this.lastPushAt = 0;
      return;
    }

    const now = Date.now();

    if (now - this.lastTokenCheck >= TOKEN_CHECK_INTERVAL) {
      this.lastTokenCheck = now;
      this.checkTokens();
    }

    // 日志订阅独立于状态页的自动刷新配置
    for (const client of this.clients.values()) {
      this.pushLogs(client);
    }

    const config = readScreenConfig();
    if (!config.autoRefresh) return;

    if (now - this.lastPushAt < config.interval * 1000) return;
    this.lastPushAt = now;

    if (this.pushing) return;
    this.pushing = true;
    try {
      const data = await this.getStatus();
      this.broadcast({ type: 'status', data, timestamp: Date.now() });
    } finally {
      this.pushing = false;
    }
  }

  /**
   * 检查所有连接 token 是否过期/失效
   */
  private checkTokens() {
    const serverCfg = readServerConfig();

    for (const client of this.clients.values()) {
      const user = serverCfg?.userInfo?.find((item: any) => item.username === client.username);

      let reason = '';
      if (!user || !user.skey) {
        reason = 'token_invalid';
      } else {
        try {
          jwt.verify(client.token, user.skey);
        } catch (err: any) {
          reason = err?.name === 'TokenExpiredError' ? 'token_expired' : 'token_invalid';
        }
      }

      if (!reason) continue;

      this.send(client, { type: 'logout', reason });
      try {
        client.ws.close(4001, reason);
      } catch {
        // ignore
      }
      this.remove(client.id);
    }
  }

  /**
   * 强制某个客户端下线
   */
  kick(clientId: string) {
    const client = this.clients.get(clientId);
    if (!client) return false;

    revokeToken(client.token);
    this.send(client, { type: 'logout', reason: 'kicked' });
    try {
      client.ws.close(4002, 'kicked');
    } catch {
      // ignore
    }
    this.remove(client.id);
    return true;
  }

  /**
   * 根据 token 关闭连接（退出登录时使用）
   */
  closeByToken(token: string) {
    if (!token) return;
    revokeToken(token);
    for (const client of [...this.clients.values()]) {
      if (client.token !== token) continue;
      this.send(client, { type: 'logout', reason: 'logout' });
      try {
        client.ws.close(4003, 'logout');
      } catch {
        // ignore
      }
      this.remove(client.id);
    }
  }

  /**
   * 广播状态配置变更
   */
  broadcastScreenConfig(config: ScreenConfig) {
    this.broadcast({ type: 'screen:config', data: config });
  }

  /**
   * 在线设备列表
   */
  getOnlineDevices(): OnlineDevice[] {
    return [...this.clients.values()].map(client => ({
      id: client.id,
      username: client.username,
      device: client.device,
      browser: client.browser,
      os: client.os,
      ip: client.ip,
      connectedAt: client.connectedAt,
    }));
  }

  private remove(clientId: string) {
    if (!this.clients.delete(clientId)) return;
    this.broadcastDevices();
  }

  private broadcastDevices() {
    this.broadcast({ type: 'devices', data: this.getOnlineDevices() });
  }

  private broadcast(payload: any) {
    for (const client of this.clients.values()) {
      this.send(client, payload);
    }
  }

  private send(client: PanelClient, payload: any) {
    this.sendRaw(client.ws, payload);
  }

  private sendRaw(ws: WebSocket, payload: any) {
    if (ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(payload));
    } catch (err) {
      logger.error('[micro-webui][panel] 发送消息失败:', err);
    }
  }

  private getTokenFromRequest(req: IncomingMessage) {
    try {
      const url = new URL(req.url || '', 'http://localhost');
      return url.searchParams.get('token') || '';
    } catch {
      return '';
    }
  }

  private getIp(req: IncomingMessage) {
    const forwarded = req.headers['x-forwarded-for'];
    const raw = Array.isArray(forwarded)
      ? forwarded[0]
      : forwarded?.split(',')[0] || req.socket.remoteAddress || '';
    return String(raw).replace(/^::ffff:/, '').trim();
  }

  private parseUserAgent(ua: string) {
    let browser = '未知浏览器';
    if (/Edg\//.test(ua)) browser = 'Edge';
    else if (/MicroMessenger/.test(ua)) browser = '微信';
    else if (/Firefox\//.test(ua)) browser = 'Firefox';
    else if (/Chrome\//.test(ua)) browser = 'Chrome';
    else if (/Safari\//.test(ua)) browser = 'Safari';

    let os = '未知系统';
    if (/Windows NT/.test(ua)) os = 'Windows';
    else if (/Android/.test(ua)) os = 'Android';
    else if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS';
    else if (/Mac OS X/.test(ua)) os = 'macOS';
    else if (/Linux/.test(ua)) os = 'Linux';

    return { browser, os };
  }
}

export default new PanelManager();