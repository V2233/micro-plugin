import jwt from 'jsonwebtoken';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';
//@ts-ignore
import { Cfg } from '@/config';
import { pluginInfo } from '@/env';

export type TokenFailReason = 'missing' | 'expired' | 'invalid';

const revokedTokens = new Map<string, number>();

/**
 * 主动作废 token（退出登录、强制下线时使用）
 */
export function revokeToken(token?: string) {
  if (!token) return;
  let expireAt = Date.now() + 24 * 60 * 60 * 1000;
  try {
    const payload: any = jwt.decode(token);
    if (payload?.exp) expireAt = payload.exp * 1000;
  } catch {
    // ignore
  }
  revokedTokens.set(token, expireAt);
}

function isTokenRevoked(token: string) {
  const expireAt = revokedTokens.get(token);
  if (!expireAt) return false;
  if (expireAt <= Date.now()) {
    revokedTokens.delete(token);
    return false;
  }
  return true;
}

export interface TokenVerifyResult {
  ok: boolean;
  reason?: TokenFailReason;
  payload?: { username: string; [key: string]: any };
  user?: any;
  skey?: string;
}

/**
 * 直接读取 server.yaml，避免登录后配置缓存尚未刷新导致的鉴权失败
 */
export function readServerConfig(): any {
  try {
    const file = join(pluginInfo.ROOT_PATH, 'config', 'config', 'server.yaml');
    return YAML.parse(readFileSync(file, 'utf8'));
  } catch {
    return Cfg.getConfig('server');
  }
}

/**
 * 校验登录 token。
 * 通过 token 内的 username 反查用户，再使用该用户的 skey 验签，
 * 这样同一账号的多个设备可以同时保持登录（多端在线）。
 */
export async function verifyToken(token?: string): Promise<TokenVerifyResult> {
  if (!token) return { ok: false, reason: 'missing' };
  if (isTokenRevoked(token)) return { ok: false, reason: 'invalid' };

  let payload: any;
  try {
    payload = jwt.decode(token);
  } catch {
    return { ok: false, reason: 'invalid' };
  }

  if (!payload || typeof payload !== 'object' || !payload.username) {
    return { ok: false, reason: 'invalid' };
  }

  const serverCfg = readServerConfig();
  const user = serverCfg?.userInfo?.find((item: any) => item.username === payload.username);
  if (!user || !user.skey) return { ok: false, reason: 'invalid' };

  try {
    jwt.verify(token, user.skey);
    return { ok: true, payload, user, skey: user.skey };
  } catch (err: any) {
    return {
      ok: false,
      reason: err?.name === 'TokenExpiredError' ? 'expired' : 'invalid',
      payload,
    };
  }
}
