import { YamlHandler } from '@/config';
import { pluginInfo } from '@/env';
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface ScreenConfig {
  autoRefresh: boolean;
  interval: number;
}

const DEFAULT_CONFIG: ScreenConfig = {
  autoRefresh: false,
  interval: 10,
};

const MIN_INTERVAL = 0.5;
const MAX_INTERVAL = 3600;

let cachedConfig: ScreenConfig | null = null;
let cachedMtime = 0;

/**
 * 获取状态配置文件路径，不存在时从默认配置复制
 */
export function ensureScreenConfigFile() {
  const cfgPath = join(pluginInfo.ROOT_PATH, 'config', 'config', 'screen.yaml');
  if (!existsSync(cfgPath)) {
    const defPath = join(pluginInfo.ROOT_PATH, 'config', 'default_config', 'screen.yaml');
    mkdirSync(dirname(cfgPath), { recursive: true });
    if (existsSync(defPath)) {
      copyFileSync(defPath, cfgPath);
    } else {
      writeFileSync(cfgPath, 'autoRefresh: false\ninterval: 10\n', 'utf8');
    }
  }
  return cfgPath;
}

/**
 * 归一化状态配置
 */
export function normalizeScreenConfig(config: any): ScreenConfig {
  const rawAutoRefresh =
    config?.autoRefresh !== undefined ? config.autoRefresh : config?.isAutoUpdated;
  const rawInterval = config?.interval !== undefined ? config.interval : config?.updateInterval;

  const autoRefresh =
    rawAutoRefresh === true || rawAutoRefresh === 'true' || rawAutoRefresh === 1;

  const intervalNum = Number(rawInterval);
  const interval = Number.isFinite(intervalNum)
    ? Math.min(MAX_INTERVAL, Math.max(MIN_INTERVAL, intervalNum))
    : DEFAULT_CONFIG.interval;

  return { autoRefresh, interval };
}

/**
 * 读取状态配置（带 mtime 缓存，供定时推送高频读取）
 */
export function readScreenConfig(): ScreenConfig {
  try {
    const file = ensureScreenConfigFile();
    const mtime = statSync(file).mtimeMs;
    if (cachedConfig && mtime === cachedMtime) return cachedConfig;

    const doc = new YamlHandler(file);
    cachedConfig = normalizeScreenConfig(doc.jsonData);
    cachedMtime = mtime;
    return cachedConfig;
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

/**
 * 写入状态配置
 */
export function writeScreenConfig(patch: Partial<ScreenConfig>): ScreenConfig {
  const file = ensureScreenConfigFile();
  const doc = new YamlHandler(file);
  const current = normalizeScreenConfig(doc.jsonData);
  const next = normalizeScreenConfig({ ...current, ...patch });

  doc.document.setIn(['autoRefresh'], next.autoRefresh);
  doc.document.setIn(['interval'], next.interval);
  doc.save();

  cachedConfig = next;
  try {
    cachedMtime = statSync(file).mtimeMs;
  } catch {
    cachedMtime = 0;
  }
  return next;
}