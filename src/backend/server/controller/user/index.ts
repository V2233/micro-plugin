//@ts-ignore
import { Cfg } from '@/config';
import { getAllWebAddress } from '@/utils';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import PanelManager from '../../app/webui/panel/index.js';

class UserController {
  // 登录
  async login(ctx: any) {
    const { userInfo } = await Cfg.getConfig('server');
    const res = ctx.request.body;
    const { username, password } = res;
    //查看用户信息是否包含有次token用户
    const checkUserIndex = userInfo.findIndex(
      item => item.username === username && item.password === password
    );
    //没有返回失败的信息
    if (checkUserIndex == -1) {
      ctx.body = {
        code: 403,
        data: 'error: 账户或密码不对！',
      };
      return;
    }
    const skey = crypto.createHash('sha256').update(password).digest('hex');
    const expires = userInfo[checkUserIndex].expires || '86400s';
    const token = jwt.sign({ username, jti: crypto.randomUUID() }, skey, { expiresIn: expires });
    Cfg.setConfig(
      { ...userInfo[checkUserIndex], token, skey, expires },
      ['userInfo', String(checkUserIndex)],
      'server'
    );
    ctx.body = {
      code: 200,
      data: token,
    };
  }

  // 登出
  async logOut(ctx: any) {
    PanelManager.closeByToken(ctx.request.header.token);
    //如果有返回成功信息
    ctx.body = {
      code: 200,
      message: 'success',
      // data: userInfo[0]
    };
  }

  // 在线设备列表
  async getDevices(ctx: any) {
    ctx.body = {
      code: 200,
      message: 'success',
      data: PanelManager.getOnlineDevices(),
    };
  }

  // 强制设备下线
  async kickDevice(ctx: any) {
    const clientId = ctx.request.body?.clientId;
    if (!clientId) {
      ctx.body = {
        code: 400,
        message: '缺少设备标识',
      };
      return;
    }

    const ok = PanelManager.kick(clientId);
    ctx.body = {
      code: ok ? 200 : 404,
      message: ok ? 'success' : '设备不在线',
    };
  }

  // 用户信息
  async userInfo(ctx: any) {
    const { userInfo } = await Cfg.getConfig('server');
    const masterQQ = Cfg.masterQQ;
    const username = ctx.state?.user?.username;
    const user = userInfo.find(item => item.username === username);
    //如果有返回成功信息
    if (user) {
      ctx.body = {
        code: 200,
        message: 'success',
        data: {
          ...user,
          password: undefined,
          skey: undefined,
          token: undefined,
          masterQQ: Array.isArray(masterQQ) ? masterQQ[0] : masterQQ,
        },
      };
    } else {
      ctx.body = {
        code: 403,
        message: '未找到该用户登录',
      };
    }
  }

  // ws获取后端连接地址
  async getPort(ctx) {
    const { local, remote } = await getAllWebAddress();

    ctx.body = {
      code: 200,
      message: 'success',
      data: {
        publicAddress: remote[0].replace('http', 'ws').replace('https', 'wss'),
        privateAddress: local[0].replace('http', 'ws').replace('https', 'wss'),
      },
    };
  }

  // 获取本机web地址
  async getWebAddress(ctx) {
    const { hostname } = ctx.request.body;
    if (hostname) {
      Cfg.setConfig(hostname, ['server', 'host'], 'server');
      const { port } = (await Cfg.getConfig('server')).server;
      ctx.body = {
        code: 200,
        message: 'success',
        data: {
          hostname: hostname,
          port: port,
        },
      };
    } else {
      ctx.body = {
        code: 500,
        message: 'error',
        data: '保存服务端地址失败',
      };
    }
  }
}

export default new UserController();
