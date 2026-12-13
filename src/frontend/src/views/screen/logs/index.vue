<template>
  <div class="logs-page">
    <div class="page-head">
      <div class="head-info">
        <div class="page-title">日志</div>
        <div class="page-subtitle">实时查看 Bot 运行日志，自动跟随最新输出</div>
      </div>
      <div class="head-actions">
        <span
          class="live-indicator"
          :class="{ active: autoRefresh && reachable, offline: !reachable }"
        >
          <span class="dot"></span>
          {{ !reachable ? '重连中' : autoRefresh ? '实时' : '已暂停' }}
        </span>
        <el-button icon="Refresh" :loading="loading" @click="refreshNow">刷新</el-button>
        <el-popover placement="bottom-end" title="日志设置" :width="300" trigger="click">
          <el-form label-width="76px">
            <el-form-item label="窗口高度">
              <el-slider v-model="viewHeight" :min="360" :max="1000" :step="20" />
            </el-form-item>
            <el-form-item label="字体大小">
              <el-slider v-model="fontSize" :min="12" :max="22" />
            </el-form-item>
            <el-form-item label="显示行数">
              <el-slider v-model="pageSize" :min="100" :max="1000" :step="50" />
            </el-form-item>
            <el-form-item label="刷新间隔">
              <el-slider v-model="refreshInterval" :min="2" :max="10" />
            </el-form-item>
          </el-form>
          <template #reference>
            <el-button icon="Setting" circle title="日志设置"></el-button>
          </template>
        </el-popover>
      </div>
    </div>

    <el-card class="logs-card" shadow="never">
      <template #header>
        <div class="card-header">
          <div class="card-title-wrap">
            <span class="card-title">日志输出</span>
            <el-tag size="small" effect="plain">{{ curLogDisplay }}</el-tag>
            <span class="line-count">{{ total }} 行</span>
            <span v-if="logs.length < total" class="line-count">
              · 显示最近 {{ logs.length }} 行
            </span>
          </div>
          <div class="card-actions">
            <el-select
              v-model="curLog"
              size="small"
              class="log-select"
              placeholder="选择日志"
              @change="onLogChange"
            >
              <el-option label="最新日志" value="0" />
              <el-option
                v-for="(item, index) in logsList"
                :key="index"
                :label="item.replace('command.', '')"
                :value="item"
              />
            </el-select>
            <el-switch
              v-model="autoRefresh"
              size="small"
              inline-prompt
              active-text="自动"
              inactive-text="暂停"
            />
            <span class="updated-at" v-if="updatedAt">更新于 {{ updatedAt }}</span>
          </div>
        </div>
      </template>

      <div class="log-view-wrap">
        <div
          ref="viewRef"
          class="log-view"
          :style="{ height: `${viewHeight}px`, fontSize: `${fontSize}px` }"
          @scroll="onScroll"
        >
          <div class="log-empty" v-if="!logs.length">
            <el-icon :size="30"><Document /></el-icon>
            <span>暂无日志内容</span>
          </div>
          <div
            v-for="(item, index) in logs"
            :key="item.line ?? index"
            class="log-line"
            :class="levelClass(item.level)"
          >
            <span class="line-no">{{ item.line ?? index + 1 }}</span>
            <span class="line-time">{{ item.time || '--:--:--' }}</span>
            <span class="line-level">{{ item.level || 'LOG' }}</span>
            <span class="line-detail" v-html="renderDetail(item)"></span>
          </div>
        </div>

        <el-button
          v-if="!atBottom && logs.length"
          class="back-latest"
          type="primary"
          size="small"
          icon="ArrowDown"
          @click="scrollToBottom"
        >
          回到最新
        </el-button>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import type { LogItem } from '@/api/screen/type';
import usePanelStore from '@/store/modules/panel';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const panelStore = usePanelStore();

const PREF_KEY = 'micro:logs:prefs';

const logs = ref<LogItem[]>([]);
const logsList = ref<string[]>([]);
const latestLog = ref('');
const curLog = ref('0');
const total = ref(0);
const loading = ref(false);
const reachable = ref(true);
const updatedAt = ref('');

const viewHeight = ref(560);
const fontSize = ref(13);
const pageSize = ref(300);
const autoRefresh = ref(true);
const refreshInterval = ref(3);

const viewRef = ref<HTMLElement>();
const atBottom = ref(true);

const curLogDisplay = computed(() => {
  if (curLog.value === '0') {
    return latestLog.value ? latestLog.value.replace('command.', '') : '最新日志';
  }
  return curLog.value.replace('command.', '');
});

const levelClass = (level: string) => {
  const value = (level || 'stdout').toLowerCase();
  if (value === 'warning') return 'level-warn';
  if (value === 'erro') return 'level-error';
  return `level-${value}`;
};

type AnsiStyle = {
  color?: string;
  background?: string;
  bold?: boolean;
  dim?: boolean;
  underline?: boolean;
};

const ANSI_COLORS = [
  '#57606a',
  '#cf222e',
  '#1a7f37',
  '#9a6700',
  '#0969da',
  '#8250df',
  '#1b7c83',
  '#6e7781',
];
const ANSI_BRIGHT_COLORS = [
  '#6e7781',
  '#d1242f',
  '#1f883d',
  '#bf8700',
  '#218bff',
  '#a475f9',
  '#3192aa',
  '#8c959f',
];

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, char => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[char] ?? char;
  });

const color256 = (value: number) => {
  if (value < 8) return ANSI_COLORS[value] ?? '#57606a';
  if (value < 16) return ANSI_BRIGHT_COLORS[value - 8] ?? '#8c959f';
  if (value >= 232) {
    const gray = 8 + (value - 232) * 10;
    return `rgb(${gray},${gray},${gray})`;
  }
  const index = value - 16;
  const toChannel = (part: number) => (part === 0 ? 0 : 55 + part * 40);
  return `rgb(${toChannel(Math.floor(index / 36))},${toChannel(Math.floor((index % 36) / 6))},${toChannel(index % 6)})`;
};

const applySgr = (params: string, style: AnsiStyle) => {
  const codes: number[] = params ? params.split(';').map(part => Number(part) || 0) : [0];

  for (let i = 0; i < codes.length; i++) {
    const code = codes[i] ?? 0;
    if (code === 0) {
      style.color = undefined;
      style.background = undefined;
      style.bold = false;
      style.dim = false;
      style.underline = false;
    } else if (code === 1) {
      style.bold = true;
    } else if (code === 2) {
      style.dim = true;
    } else if (code === 4) {
      style.underline = true;
    } else if (code === 22) {
      style.bold = false;
      style.dim = false;
    } else if (code === 24) {
      style.underline = false;
    } else if (code === 39) {
      style.color = undefined;
    } else if (code === 49) {
      style.background = undefined;
    } else if (code >= 30 && code <= 37) {
      style.color = ANSI_COLORS[code - 30] ?? '#57606a';
    } else if (code >= 90 && code <= 97) {
      style.color = ANSI_BRIGHT_COLORS[code - 90] ?? '#8c959f';
    } else if (code >= 40 && code <= 47) {
      style.background = ANSI_COLORS[code - 40] ?? '#57606a';
    } else if (code >= 100 && code <= 107) {
      style.background = ANSI_BRIGHT_COLORS[code - 100] ?? '#8c959f';
    } else if (code === 38 || code === 48) {
      const isForeground = code === 38;
      const mode = codes[i + 1];
      const first = codes[i + 2] ?? 0;
      if (mode === 5 && Number.isFinite(first)) {
        const color = color256(first);
        if (isForeground) style.color = color;
        else style.background = color;
        i += 2;
      } else if (mode === 2 && Number.isFinite(first)) {
        const color = `rgb(${first},${codes[i + 3] ?? 0},${codes[i + 4] ?? 0})`;
        if (isForeground) style.color = color;
        else style.background = color;
        i += 4;
      }
    }
  }
};

const renderSegment = (text: string, style: AnsiStyle, hasContent: boolean) => {
  if (!text) return '';

  const styles: string[] = [];
  if (style.color) styles.push(`color:${style.color}`);
  if (style.background) styles.push(`background-color:${style.background}`);
  if (style.bold) styles.push('font-weight:600');
  if (style.dim) styles.push('opacity:.72');
  if (style.underline) styles.push('text-decoration:underline');

  const trimmed = text.trim();
  // 日志开头的 [  stdin  ]、[  Server  ] 这类作用域，按 ANSI 颜色包成和等级标签一致的胶囊
  const isScope = !hasContent && !!style.color && /^\[[^\]\n]{1,40}\]$/.test(trimmed);

  if (isScope) {
    const space = /\s$/.test(text) ? ' ' : '';
    const label = trimmed.replace(/\s+/g, ' ');
    return `<span class="log-scope" style="${styles.join(';')}">${escapeHtml(label)}</span>${space}`;
  }

  const content = escapeHtml(text);
  return styles.length ? `<span style="${styles.join(';')}">${content}</span>` : content;
};

const renderAnsi = (raw: string) => {
  if (!raw) return '';
  if (!raw.includes('\u001b')) return escapeHtml(raw);

  let result = '';
  let lastIndex = 0;
  let hasContent = false;
  const style: AnsiStyle = {};
  const regex = /\u001b\[([0-9;]*)m/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(raw))) {
    const text = raw.slice(lastIndex, match.index);
    result += renderSegment(text, style, hasContent);
    if (text.trim()) hasContent = true;
    applySgr(match[1] ?? '', style);
    lastIndex = regex.lastIndex;
  }

  result += renderSegment(raw.slice(lastIndex), style, hasContent);
  return result;
};

const renderDetail = (item: LogItem) => renderAnsi(String(item.rawDetail ?? item.detail ?? ''));

const nowText = (timestamp = Date.now()) => {
  const date = new Date(timestamp);
  return [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map(value => String(value).padStart(2, '0'))
    .join(':');
};

const scrollToBottom = () => {
  const el = viewRef.value;
  if (!el) return;
  el.scrollTop = el.scrollHeight;
  atBottom.value = true;
};

const onScroll = () => {
  const el = viewRef.value;
  if (!el) return;
  atBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
};

/**
 * 应用后端 ws 下发的日志快照
 */
const applyLogs = (data: any) => {
  if (!data) return;

  if (data.curLog) latestLog.value = data.curLog;
  if (curLog.value !== '0' && Array.isArray(data.logList) && data.logList.length) {
    logsList.value = data.logList;
    if (!data.logList.includes(curLog.value)) curLog.value = '0';
  } else if (Array.isArray(data.logList)) {
    logsList.value = data.logList;
  }

  logs.value = Array.isArray(data.logs) ? data.logs : [];
  total.value = Number(data.total) || logs.value.length;
  updatedAt.value = nowText(panelStore.logsUpdatedAt || Date.now());
  reachable.value = true;
  loading.value = false;

  nextTick(() => {
    if (atBottom.value) scrollToBottom();
  });
};

/**
 * 把当前页面配置同步给后端日志订阅
 */
const syncLogs = () => {
  loading.value = true;
  panelStore.subscribeLogs({
    id: curLog.value,
    size: pageSize.value,
    interval: autoRefresh.value ? refreshInterval.value : 0,
  });
};

const refreshNow = () => {
  atBottom.value = true;
  loading.value = true;
  panelStore.requestLogs();
};

const onLogChange = () => {
  logs.value = [];
  total.value = 0;
  atBottom.value = true;
  syncLogs();
};

const savePrefs = () => {
  try {
    localStorage.setItem(
      PREF_KEY,
      JSON.stringify({
        viewHeight: viewHeight.value,
        fontSize: fontSize.value,
        pageSize: pageSize.value,
        autoRefresh: autoRefresh.value,
        refreshInterval: refreshInterval.value,
      })
    );
  } catch {
    // ignore
  }
};

const loadPrefs = () => {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (!raw) {
      viewHeight.value = Math.min(900, Math.max(420, window.innerHeight - 320));
      return;
    }
    const prefs = JSON.parse(raw);
    if (Number(prefs.viewHeight) >= 360) viewHeight.value = Number(prefs.viewHeight);
    if (Number(prefs.fontSize) >= 12) fontSize.value = Number(prefs.fontSize);
    if (Number(prefs.pageSize) >= 100) pageSize.value = Number(prefs.pageSize);
    if (Number(prefs.refreshInterval) >= 2) refreshInterval.value = Number(prefs.refreshInterval);
    autoRefresh.value = prefs.autoRefresh !== false;
  } catch {
    // ignore
  }
};

watch(autoRefresh, () => {
  savePrefs();
  syncLogs();
});

watch(refreshInterval, () => {
  savePrefs();
  if (autoRefresh.value) syncLogs();
});

watch([viewHeight, fontSize], () => {
  savePrefs();
});

watch(pageSize, () => {
  savePrefs();
  syncLogs();
});

watch(
  () => panelStore.logsSeq,
  () => applyLogs(panelStore.logsData)
);

watch(
  () => panelStore.logsRefreshing,
  refreshing => {
    if (!refreshing) loading.value = false;
  }
);

watch(
  () => panelStore.connected,
  connected => {
    reachable.value = connected;
    if (!connected) loading.value = false;
  }
);

onMounted(() => {
  loadPrefs();
  reachable.value = panelStore.connected;
  syncLogs();
});

onBeforeUnmount(() => {
  panelStore.unsubscribeLogs();
});
</script>

<style scoped lang="scss">
@use '@fontsource/roboto-mono/index.css' as *;

.logs-page {
  width: 100%;
  box-sizing: border-box;
  padding-bottom: 8px;
}

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 20px;

  .page-title {
    font-size: 22px;
    font-weight: 600;
    line-height: 1.4;
  }

  .page-subtitle {
    margin-top: 6px;
    font-size: 13px;
    color: var(--el-text-color-regular);
  }
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.live-indicator {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--el-text-color-secondary);

  .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background-color: var(--el-text-color-placeholder);
  }

  &.active {
    color: var(--el-color-success);

    .dot {
      background-color: var(--el-color-success);
      box-shadow: 0 0 0 3px var(--el-color-success-light-9);
    }
  }

  &.offline {
    color: var(--el-color-warning);

    .dot {
      background-color: var(--el-color-warning);
    }
  }
}

.logs-card {
  :deep(.el-card__header) {
    padding: 14px 18px;
  }

  :deep(.el-card__body) {
    padding: 14px 16px 16px;
  }
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.card-title-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;

  .card-title {
    font-size: 15px;
    font-weight: 600;
  }

  .line-count {
    font-size: 12px;
    color: var(--el-text-color-secondary);
    font-variant-numeric: tabular-nums;
  }
}

.card-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;

  .log-select {
    width: 180px;
  }

  .updated-at {
    font-size: 12px;
    color: var(--el-text-color-secondary);
    font-variant-numeric: tabular-nums;
  }
}

.log-view-wrap {
  position: relative;
}

.log-view {
  overflow: auto;
  padding: 6px 0;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
  background-color: var(--el-fill-color-lighter);
  color: var(--el-text-color-primary);
  font-family: 'Roboto Mono', monospace, serif;

  &::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }

  &::-webkit-scrollbar-thumb {
    border-radius: 4px;
    background-color: var(--el-border-color);
  }
}

.log-line {
  display: grid;
  grid-template-columns: 52px 92px 64px minmax(0, 1fr);
  gap: 10px;
  align-items: start;
  padding: 3px 12px;
  border-left: 2px solid transparent;
  line-height: 1.65;
  transition: background-color 0.15s;

  &:hover {
    background-color: var(--el-fill-color-light);
  }
}

.line-no {
  color: var(--el-text-color-placeholder);
  text-align: right;
  user-select: none;
  font-variant-numeric: tabular-nums;
}

.line-time {
  color: var(--el-text-color-secondary);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.line-level {
  display: inline-block;
  padding: 0 6px;
  border-radius: 6px;
  background-color: var(--el-fill-color);
  color: var(--el-text-color-secondary);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.7;
  text-align: center;
  text-transform: uppercase;
}

.line-detail {
  min-width: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.log-scope {
  display: inline-block;
  margin-right: 6px;
  padding: 0 6px;
  border-radius: 6px;
  background-color: var(--el-fill-color);
  background-color: color-mix(in srgb, currentColor 14%, transparent);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.7;
  white-space: nowrap;
}

.level-info .line-level {
  color: var(--el-color-primary);
  background-color: var(--el-color-primary-light-9);
}

.level-warn {
  border-left-color: var(--el-color-warning);

  .line-level {
    color: var(--el-color-warning);
    background-color: var(--el-color-warning-light-9);
  }
}

.level-error,
.level-fatal {
  border-left-color: var(--el-color-danger);

  .line-level {
    color: var(--el-color-danger);
    background-color: var(--el-color-danger-light-9);
  }
}

.level-mark {
  border-left-color: var(--el-color-success);

  .line-level {
    color: var(--el-color-success);
    background-color: var(--el-color-success-light-9);
  }
}

.level-debug,
.level-trace {
  .line-level {
    color: var(--el-text-color-secondary);
    background-color: var(--el-fill-color);
  }
}

.level-stdout .line-level {
  color: var(--el-text-color-regular);
}

.log-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 100%;
  color: var(--el-text-color-secondary);
  font-family: var(--el-font-family);
  font-size: 13px;
}

.back-latest {
  position: absolute;
  right: 18px;
  bottom: 18px;
  box-shadow: var(--el-box-shadow);
}

@media (max-width: 900px) {
  .page-head {
    align-items: flex-start;
  }

  .head-actions {
    width: 100%;
  }

  .card-actions {
    width: 100%;

    .log-select {
      flex: 1;
      min-width: 140px;
    }
  }

  .log-line {
    grid-template-columns: 64px minmax(0, 1fr);
  }

  .line-no,
  .line-time {
    display: none;
  }

  .line-level {
    grid-column: 1;
  }

  .line-detail {
    grid-column: 2;
  }
}
</style>
