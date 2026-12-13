import request from '@/utils/request';
import type { logType, ScreenConfig } from './type';

enum API {
  LOGS_URL = '/bot/logs',
  STATUS_URL = '/bot/status',
  CONFIG_URL = '/screen/config',
}

// 日志接口
export const reqLogs = (id: string | number, page = 0, pageSize = 50, tail = false) => {
  return request.get<any, logType>(
    API.LOGS_URL + '?id=' + id + '&page=' + page + '&size=' + pageSize + (tail ? '&tail=1' : '')
  );
};

// 状态接口
export const reqStstus = () => {
  return request.get<any, any>(API.STATUS_URL);
};

// 获取状态推送配置
export const reqGetScreenConfig = () => {
  return request.get<any, any>(API.CONFIG_URL);
};

// 修改状态推送配置（写入后端配置文件）
export const reqSetScreenConfig = (data: Partial<ScreenConfig>) => {
  return request.post<any, any>(API.CONFIG_URL, data);
};
