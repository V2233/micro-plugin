<template>
  <el-card class="message-card" shadow="never">
    <template #header>
      <div class="msg-header">
        <span class="msg-title">实时消息</span>
        <el-tag size="small" effect="plain">{{ msgQueue.length }} 条</el-tag>
      </div>
    </template>

    <div class="msg-list" ref="scrollContainer">
      <el-empty
        v-if="!msgQueue.length"
        description="等待消息接收…"
        :image-size="72"
      />

      <div class="msg-item" v-for="(e, index) in msgQueue" :key="index">
        <div class="msg-meta">
          <span class="msg-from" @click="initMsg(e)">
            <template v-if="e.group_id">
              {{ `[${e.group_id}：${e.group_name}][${e.sender.user_id}：${e.sender.card}]` }}
            </template>
            <template v-else>
              {{ `[${e.sender.user_id}：${e.sender.nickname}]` }}
            </template>
          </span>
        </div>

        <div class="msg-body">
          <template v-for="(seg, id) in e.message" :key="id">
            <span v-if="seg.type === 'at'" class="seg-at">@{{ seg.qq }}{{ seg.text }}</span>
            <span v-else-if="seg.type === 'text'">{{ seg.text }}</span>
            <img
              v-else-if="seg.type === 'image'"
              class="msg-img"
              :src="seg.url ?? seg.file"
              referrerpolicy="no-referrer"
              :style="{ maxWidth: screenStore.settings.imageWidth + 'px' }"
            />
          </template>
        </div>
      </div>
    </div>

    <div class="reply-bar" v-if="replyTarget">
      <span class="reply-to">回复 {{ replyTarget.label }}</span>
      <el-input
        v-model="preSentMsg.params.msg"
        size="small"
        placeholder="输入内容后回车发送"
        @keyup.enter="sendMsg"
      />
      <el-button type="primary" size="small" @click="sendMsg">发送</el-button>
      <el-button text size="small" @click="cancelReply">取消</el-button>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import Ws from '@/api/ws/index';
import useScreenStore from '@/store/modules/screen';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const ws = ref(new Ws());
const screenStore = useScreenStore();
const scrollContainer = ref<HTMLElement>();

let timeId: any;

const replyTarget = ref<{ label: string } | null>(null);

const preSentMsg = ref({
  type: 'message',
  action: 'send_message',
  params: {
    type: '',
    id: '',
    msg: '',
  },
});

const msgQueue = computed(() => {
  const newQueue: any[] = [];
  ws.value.msgQueue.map((Q: { type: string; action: string; params: any }) => {
    if (Q.type === 'message' && Q.action === 'e_info') {
      newQueue.push(Q.params);
    }
  });
  return newQueue;
});

const scrollToBottom = async () => {
  await nextTick();
  if (!scrollContainer.value || !screenStore.settings.isAutoScroll) return;
  scrollContainer.value.scrollTop = scrollContainer.value.scrollHeight;
};

const initMsg = (e: any) => {
  if (e.group_id) {
    preSentMsg.value.params.type = 'group';
    preSentMsg.value.params.id = e.group_id;
    replyTarget.value = { label: `群 ${e.group_id}` };
  } else {
    preSentMsg.value.params.type = 'private';
    preSentMsg.value.params.id = e.sender.user_id;
    replyTarget.value = { label: `好友 ${e.sender.user_id}` };
  }
};

const sendMsg = () => {
  if (!preSentMsg.value.params.msg.trim()) return;
  ws.value.sendWs(JSON.stringify(preSentMsg.value));
  preSentMsg.value.params.msg = '';
};

const cancelReply = () => {
  replyTarget.value = null;
  preSentMsg.value.params.msg = '';
};

watch(
  () => ws.value.msgQueue,
  () => {
    scrollToBottom();
  },
  { deep: true }
);

onMounted(async () => {
  try {
    await ws.value.openWs();
  } catch (err) {
    console.error('消息通道连接失败:', err);
  }

  timeId = setInterval(() => {
    const difNum = msgQueue.value.length - screenStore.curMsgQueueLength;
    screenStore.msgQps.push({
      qps: difNum,
      time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
    });
    if (screenStore.msgQps.length > 15) {
      screenStore.msgQps.shift();
    }
    screenStore.curMsgQueueLength = msgQueue.value.length;
  }, 1000 * screenStore.settings.qpsInterval);
});

onBeforeUnmount(() => {
  ws.value.closeWs();
  clearInterval(timeId);
});
</script>

<style scoped lang="scss">
.message-card {
  width: 100%;
  box-sizing: border-box;
}

.msg-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  .msg-title {
    font-size: 15px;
    font-weight: 600;
  }
}

.msg-list {
  max-height: 420px;
  min-height: 160px;
  overflow-y: auto;
  padding-right: 6px;
}

.msg-item {
  padding: 10px 2px;
  font-size: 13px;
  line-height: 1.7;

  & + .msg-item {
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .msg-meta {
    margin-bottom: 2px;
    font-size: 12px;
    color: var(--el-text-color-regular);

    .msg-from {
      cursor: pointer;

      &:hover {
        color: var(--el-color-primary);
      }
    }
  }

  .msg-body {
    color: var(--el-text-color-primary);
    word-break: break-word;

    .seg-at {
      margin-right: 2px;
      color: var(--el-color-primary);
    }

    .msg-img {
      display: block;
      width: auto;
      height: auto;
      max-width: 100%;
      margin-top: 6px;
      border-radius: 8px;
    }
  }
}

.reply-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--el-border-color-lighter);

  .reply-to {
    flex-shrink: 0;
    font-size: 12px;
    color: var(--el-text-color-regular);
  }

  .el-input {
    flex: 1 1 200px;
    min-width: 0;
  }
}
</style>