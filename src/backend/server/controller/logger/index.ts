import { botInfo } from '@/env';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { getLatestLog, parseLog } from './logs.js';

let curLog = '';

/**
 * 读取日志并按页返回，HTTP 和面板 WebSocket 共用
 */
export function getLogsPayload(id: any, page = 0, size = 50, tail = false) {
  const logs = readdirSync(join(botInfo.WORK_PATH, 'logs'));

  let resLogs = [];
  const p = Number(page) || 0;
  const pageSize = Math.max(1, Number(size) || 50);
  const fromTail = tail === true;
  let lines: string[] = [];
  let selectedLog = '';

  if (logs.length == 0) {
    resLogs = [
      {
        time: '',
        level: 'WARN',
        detail: '当前日志为空，请机器人发送消息后刷新日志！',
      },
    ];
  } else {
    const selected = id == '0' || !id ? '' : String(id);
    selectedLog = selected && logs.includes(selected) ? selected : getLatestLog(logs) || logs[0];
    curLog = selectedLog;
    const logText = readFileSync(join(botInfo.WORK_PATH, 'logs', selectedLog), 'utf8');
    lines = logText.split('\n');

    let start = pageSize * p;
    let end = Math.min(start + pageSize, lines.length);
    if (fromTail) {
      // page=0 返回最新的一段，page 越大越靠前
      end = Math.max(0, lines.length - pageSize * p);
      start = Math.max(0, end - pageSize);
    }

    const sliceLogs = lines.slice(start, end);
    resLogs = sliceLogs
      .map((line, index) => ({
        ...parseLog(line.trim()),
        line: start + index + 1,
      }))
      .filter(item => item.detail || item.time || item.level);
  }

  return {
    logList: logs,
    logs: resLogs,
    curLog: selectedLog,
    page: p,
    total: lines.filter(line => line.trim()).length,
    hasMore: fromTail
      ? lines.length - pageSize * (p + 1) > 0
      : pageSize * (p + 1) < lines.length,
  };
}

class LogController {
  // 日志展示
  async logger(ctx: any) {
    const { id, page, size, tail } = ctx.request.query;
    const fromTail = tail === '1' || tail === 'true';

    ctx.body = {
      code: 200,
      message: 'ok',
      data: getLogsPayload(id, Number(page) || 0, +size || 50, fromTail),
    };
  }
}

export default new LogController();
