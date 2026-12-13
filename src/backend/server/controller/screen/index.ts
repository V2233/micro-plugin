import PanelManager from '../../app/webui/panel/index.js';
import { readScreenConfig, writeScreenConfig } from './config.js';

class ScreenController {
  // 获取状态推送配置
  async getConfig(ctx: any) {
    ctx.body = {
      code: 200,
      message: 'success',
      data: readScreenConfig(),
    };
  }

  // 修改状态推送配置（由前端显示设置写入）
  async setConfig(ctx: any) {
    const body = ctx.request.body || {};
    const patch: { autoRefresh?: boolean; interval?: number } = {};

    if (body.autoRefresh !== undefined) patch.autoRefresh = body.autoRefresh === true;
    if (body.interval !== undefined) patch.interval = Number(body.interval);

    const config = writeScreenConfig(patch);
    PanelManager.broadcastScreenConfig(config);

    ctx.body = {
      code: 200,
      message: 'success',
      data: config,
    };
  }
}

export default new ScreenController();
