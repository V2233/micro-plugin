import { Cfg } from '@/config';

class ServerController {
  /**
   * 重启服务
   * target: panel 仅重启面板服务 | bot 重启整个 Bot 进程
   * 与 plugins/other/restart.js 的 #重启 一致，最终调用 Bot.restart()
   */
  async restart(ctx: any) {
    const target = ctx.request.body?.target;

    if (target !== 'panel' && target !== 'bot') {
      ctx.body = {
        code: 400,
        message: '未知的重启目标',
      };
      return;
    }

    if (target === 'bot' && typeof (globalThis as any).Bot?.restart !== 'function') {
      ctx.body = {
        code: 500,
        message: '当前运行环境不支持重启 Bot',
      };
      return;
    }

    ctx.body = {
      code: 200,
      message: 'success',
      data: { target },
    };

    // 先返回响应，再执行重启，避免请求被重启过程中断
    setTimeout(async () => {
      try {
        if (target === 'panel') {
          const port = (await Cfg.getConfig('server'))?.server?.port || 23306;
          const { restartServer } = await import('../../index.js');
          await restartServer(port);
        } else {
          await (globalThis as any).Bot?.restart?.();
        }
      } catch (err: any) {
        logger.error('[micro-webui] 重启失败:', err);
      }
    }, 800);
  }
}

export default new ServerController();
