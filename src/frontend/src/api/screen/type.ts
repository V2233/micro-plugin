export interface logType {
  curLog: string;
  logList: string[];
  logText?: string;
  logs: LogItem[];
  total?: number;
  hasMore?: boolean;
  page?: number;
}

export interface LogItem {
  time: string;
  level: string;
  detail: string;
  rawDetail?: string;
  line?: number;
}

export interface ScreenConfig {
  autoRefresh: boolean;
  interval: number;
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
