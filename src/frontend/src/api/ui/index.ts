import axios from 'axios';
import request from '@/utils/request';

export type UILayout = 'micro' | 'material' | 'miuix';

export interface UIConfigType {
  layout: UILayout;
}

export interface UIConfigResponseType {
  code: number;
  message?: string;
  data: UIConfigType;
}

/**
 * 获取面板界面配置
 * 启动阶段调用，使用原生 axios 避免后端未就绪时触发全局错误提示
 */
export const reqGetUIConfig = async (): Promise<UIConfigResponseType> => {
  const res = await axios.get('/api/ui/getcfg', { timeout: 5000 });
  return res.data;
};

/**
 * 保存面板界面配置
 * @param data 界面配置
 */
export const reqSetUIConfig = (data: UIConfigType) => {
  return request.post<any, any>('/ui/setcfg', data);
};
