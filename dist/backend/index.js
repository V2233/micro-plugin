import {
  copyDirectory,
  restartServer,
  startServer,
  stopServer,
  tools_default
} from "./chunk-B7ODKMP2.js";
import {
  Bot,
  Loader,
  Logger,
  Pager,
  Plugin,
  Puppeteer,
  Segment,
  __export,
  botInfo,
  config_default,
  pluginInfo
} from "./chunk-PKLOBUWV.js";

// src/backend/index.ts
import chalk from "chalk";

// src/backend/apps.ts
var apps_exports = {};
__export(apps_exports, {
  RunPlugin: () => RunPlugin,
  Settings: () => Settings
});

// src/backend/apps/message.ts
import chokidar from "chokidar";
import schedule from "node-schedule";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { join } from "path";
var plugin = await Plugin();
var segment = await Segment();
var puppeteer = await Puppeteer();
var bot = await Bot();
var loader = await Loader();
var indexPath = join(pluginInfo.DATA_PATH, "regs.json");
var pluginsPath = join(pluginInfo.DATA_PATH, "plugins");
var pluginsList = [];
var cronTask = {};
var isTrss = /trss|Trss|TRSS/.test(botInfo.BOT_NAME);
init();
var RunPlugin = class extends plugin {
  constructor() {
    super({
      name: "\u6D88\u606F\u5904\u7406",
      event: "message"
    });
    this.priority = 4e3;
    this.rule = [
      {
        reg: /小微指令列表(.*)/,
        fnc: "viewPluginsList"
      },
      {
        reg: /小微删除指令(.*)/,
        fnc: "deletePlugin",
        permission: "master"
      }
    ];
  }
  /**
   * 接收plugin事件
   * @param e
   * @returns
   */
  async accept(e) {
    if (!isTrss) return;
    await sendMessage(e);
  }
  /**
   * 存储插件列表
   * @param value 插件对象
   * @returns
   */
  async setPluginsList(value) {
    writeFileSync(indexPath, JSON.stringify(value, null, 2), "utf-8");
  }
  /**
   * 查看指令列表
   * @returns
   */
  async viewPluginsList() {
    let pageNo = 1;
    if (!/小微指令列表(\d+)/.test(this.e.msg)) {
      pageNo = 1;
    } else {
      pageNo = Number(/.*小微指令列表(\d+)/.exec(this.e.msg)[1]);
    }
    const pluginList = JSON.parse(JSON.stringify(pluginsList));
    const pagerInstance = new Pager(pluginList, pageNo, 40);
    if (pagerInstance.records.length == 0) {
      this.e.reply("\u8D85\u51FA\u9875\u6570\u5566\uFF01");
    }
    const orderList = [];
    pagerInstance.records.forEach((plugin3, index) => {
      const msgType = plugin3.message.map((msg) => msg.type);
      const order = {
        id: index,
        reg: plugin3.reg,
        msgType: "[" + msgType.join(",") + "]",
        createTime: formatTime(plugin3.id)
      };
      orderList.push(order);
    });
    const img = await puppeteer.screenshot("micro-plugin/orders", {
      saveId: "order",
      tplFile: join(pluginInfo.PUBLIC_PATH, "html", "orders.html"),
      pluginInfo,
      botInfo,
      orderList
    });
    this.e.reply(img);
  }
  /**
   * 删除指令
   * @returns
   */
  async deletePlugin() {
    if (!/.*小微删除指令(\d+)/.test(this.e.msg)) {
      this.e.reply("\u8BF7\u53D1\u9001\u6709\u6548\u6307\u4EE4id\uFF01");
      return;
    }
    const pluginId = Number(/.*小微删除指令(\d+)/.exec(this.e.msg)[1]) || 0;
    if (pluginId >= pluginsList.length) {
      this.e.reply("\u4E0D\u5B58\u5728\u8BE5\u5E8F\u53F7\uFF0C\u5F53\u524D\u5171" + pluginsList.length + "\u6761\u6307\u4EE4\uFF01");
      return;
    }
    const pluginPath = join(pluginsPath, pluginsList[pluginId].id);
    if (existsSync(pluginPath)) {
      rmSync(pluginPath, { recursive: true, force: true });
    }
    pluginsList.splice(pluginId, 1);
    this.setPluginsList(pluginsList);
    this.e.reply("\u5220\u9664\u6210\u529F\uFF01");
  }
};
function formatTime(timeStr) {
  const pattern = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})$/;
  const match = timeStr.match(pattern);
  if (match) {
    const [fullMatch, year, month, day, hour, minute, second] = match;
    const formattedTime = `${year}/${month.padStart(2, "0")}/${day.padStart(2, "0")} ${hour}:${minute.padStart(2, "0")}:${second.padStart(2, "0")}`;
    return formattedTime;
  } else {
    return timeStr;
  }
}
function getPluginsList() {
  return JSON.parse(readFileSync(indexPath, "utf8"));
}
async function sendMessage(e = { taskId: "" }) {
  if (!e.message && !e.taskId) return false;
  let msg = "1145145141314521";
  if (e.message) {
    if (!e.msg) {
      msg = e.message.reduce((prev, next) => {
        if (next.type === "text") {
          return prev + next.text;
        }
      }, "");
    }
  }
  const msgQueue = [];
  const pluginList = JSON.parse(JSON.stringify(pluginsList));
  for (const plugin3 of pluginList) {
    if (!checkAuth(plugin3, e)) continue;
    const regexp = new RegExp(plugin3.reg, plugin3.flag);
    const pluginPath = join(pluginsPath, plugin3.id);
    if (e.taskId == plugin3.id || regexp.test(e.msg ? e.msg : msg)) {
      const { message } = plugin3;
      const msgSegList = [];
      for (const item of message) {
        switch (item.type) {
          case "code":
            const codeString = readFileSync(join(pluginPath, item.hash + ".code.js"), "utf-8");
            const asyncCodeString = `
                            return (async () => { 
                                try {    
                                    ${codeString}       
                                } catch (error) {    
                                    throw error;    
                                }    
                            })()
                        `;
            const dynamicAsyncFunction = new Function(
              "e",
              "Bot",
              "segment",
              "puppeteer",
              "logger",
              "loader",
              asyncCodeString
            );
            try {
              const startTime = Date.now();
              await dynamicAsyncFunction(e, bot, segment, puppeteer, logger, loader);
              const endTime = Date.now();
              logger.info(`[micro]\u6267\u884C[${plugin3.id}]\u4EE3\u7801\u6210\u529F\uFF0C\u8017\u65F6${endTime - startTime}ms!`);
            } catch (err) {
              logger.error(`[micro]\u6267\u884C[${plugin3.id}]\u4EE3\u7801\u51FA\u9519\uFF1A`);
              logger.error(err);
            }
            return;
          // 文本
          case "text":
            try {
              const compileText = new Function("e", "Bot", "return `" + item.data + "`");
              msgSegList.push({ type: "text", text: compileText(e, bot) });
            } catch (err) {
              logger.error(err);
            }
            break;
          // 图片
          case "image":
            if (item.url) {
              msgSegList.push(segment.image(item.url));
            } else {
              const img = await puppeteer.screenshot("micro-plugin/plugins", {
                saveId: item.hash,
                tplFile: join(pluginPath, item.hash + ".html"),
                quality: 100,
                e,
                Bot
              });
              msgSegList.push(img);
            }
            break;
          // 音频
          case "record":
            if (item.url) {
              msgSegList.push(segment.record(item.url));
            }
            break;
          // 视频
          case "video":
            if (item.url) {
              msgSegList.push({
                type: "video",
                file: await tools_default.Buffer(item.url, { http: true }),
                url: item.url
              });
            }
            break;
          // 表情
          case "face":
            msgSegList.push({ type: "face", id: Number(item.data) });
            break;
          // 骰子
          case "dice":
            msgSegList.push({ type: "dice", id: item.data });
            break;
          // 猜拳
          case "rps":
            msgSegList.push({ type: "rps", id: item.data });
            break;
          // 戳一戳(窗口抖动)
          case "poke":
            msgSegList.push({ type: "poke", id: Number(item.data) });
            break;
          // md
          case "markdown":
            const mdPath = join(pluginPath, "markdown.json");
            if (existsSync(mdPath)) {
              const mdContent = JSON.parse(readFileSync(mdPath, "utf8"));
              if (mdContent.content != "") {
                delete mdContent.params;
                msgSegList.push({ type: "markdown", content: mdContent });
              } else {
                delete mdContent.content;
                mdContent.params = mdContent.params.map((item2) => {
                  delete item2.tempString;
                  return item2;
                });
                msgSegList.push({ type: "markdown", content: mdContent, params: mdContent.params });
              }
            }
            break;
          // 按钮
          case "button":
            if (existsSync(join(pluginPath, "button.json"))) {
              const btnContent = JSON.parse(readFileSync(join(pluginPath, "button.json"), "utf8"));
              msgSegList.push({ type: "button", content: btnContent });
            }
            break;
          default:
            logger.warn("\u6682\u4E0D\u652F\u6301\u8BE5\u6D88\u606F\u7C7B\u578B\uFF01");
        }
      }
      msgQueue.push(Object.assign(plugin3, { message: msgSegList }));
    }
  }
  if (msgQueue.length == 0) return false;
  const sendMsgs = async (e2, msg2) => {
    if (e2.reply) {
      await e2.reply(msg2.message, msg2.isQuote, { at: msg2.isAt });
    } else {
      if (e2.taskId) {
        if (msg2.isGlobal === false) {
          const bots = [];
          for (const key in bot) {
            if (bot[key]?.pickGroup || bot[key]?.pickFriend) {
              bots.push(key);
            }
          }
          for (const bot_id of bots) {
            try {
              for (const g_id of msg2.groups) {
                await bot[bot_id].pickGroup(g_id).sendMsg(msg2.message);
              }
              for (const f_id of msg2.friends) {
                await bot[bot_id].pickFriend(f_id).sendMsg(msg2.message);
              }
            } catch (err) {
              logger.mark(`[Micro\u5B9A\u65F6\u4EFB\u52A1][${bot_id}]${err.message}`);
            }
          }
        }
      } else {
        if (e2.group_id) {
          await bot[e2.self_id].pickGroup(e2.group_id).sendMsg(msg2.message);
        } else {
          await bot[e2.self_id].pickFriend(e2.user_id).sendMsg(msg2.message);
        }
      }
    }
  };
  for (const msg2 of msgQueue) {
    if (msg2.delayTime) {
      if (typeof msg2.delayTime != "number") {
        msg2.delayTime = Number(msg2.delayTime);
      }
      setTimeout(async () => {
        await sendMsgs(e, msg2);
      }, msg2.delayTime);
    } else {
      await sendMsgs(e, msg2);
    }
  }
  return true;
}
function checkAuth(plugin3, e) {
  if (plugin3.reg == "" && plugin3.cron == "") return false;
  if (plugin3.isGlobal) {
    if (e.group_id) {
      if (plugin3.groups.includes(String(e.group_id))) return false;
    } else {
      if (plugin3.friends.includes(String(e.user_id))) return false;
    }
  } else {
    if (e.group_id) {
      if (!plugin3.groups.includes(String(e.group_id))) return false;
    } else if (e.user_id) {
      if (!plugin3.friends.includes(String(e.user_id))) return false;
    } else if (e.taskId) {
      return true;
    }
  }
  return true;
}
async function init() {
  if (!existsSync(pluginsPath)) {
    mkdirSync(pluginsPath, { recursive: true });
  }
  if (!existsSync(indexPath)) {
    const defaultRegsPath = join(pluginInfo.PUBLIC_PATH, "help", "regs.json");
    copyFileSync(defaultRegsPath, indexPath);
    copyDirectory(
      join(pluginInfo.PUBLIC_PATH, "help", "micro-help"),
      join(pluginsPath, "micro-help")
    );
  }
  pluginsList = getPluginsList() || [];
  if (!isTrss) {
    bot.on?.("message", async (e) => {
      await sendMessage(e);
    });
  }
  pluginsList.forEach((plugin3) => {
    if (plugin3 && plugin3?.cron) {
      cronTask[plugin3.id] = schedule.scheduleJob(plugin3.cron, async () => {
        try {
          logger.mark(`\u6267\u884C\u5B9A\u65F6\u4EFB\u52A1\uFF1A${plugin3.id}`);
          await sendMessage({ taskId: plugin3.id });
        } catch (error) {
          logger.error(
            `\u5B9A\u65F6\u4EFB\u52A1\u62A5\u9519\uFF1A
\u4EFB\u52A1Id: ${plugin3.id}
\u6B63\u5219\u8868\u8FBE\u5F0F\uFF1A${plugin3.reg}
cron\u8868\u8FBE\u5F0F\uFF1A${plugin3.reg}
\u63A8\u9001\u7FA4\uFF1A${plugin3.groups.toString()}
\u63A8\u9001\u597D\u53CB\uFF1A${plugin3.friends.toString()}`
          );
          logger.error(error);
        }
      });
    }
  });
  const watcher = chokidar.watch(indexPath);
  watcher.on("change", () => {
    pluginsList = getPluginsList();
    logger.mark(`[Micro][\u66F4\u6539\u6307\u4EE4\u5217\u8868][\u5F53\u524D${pluginsList.length}\u6761\u6307\u4EE4]`);
    Object.keys(cronTask).forEach((key) => {
      cronTask[key].cancel();
      delete cronTask[key];
    });
    pluginsList.forEach((plugin3) => {
      if (plugin3 && plugin3?.cron) {
        cronTask[plugin3.id] = schedule.scheduleJob(plugin3.cron, async () => {
          try {
            logger.mark(`\u6267\u884C\u5B9A\u65F6\u4EFB\u52A1\uFF1A${plugin3.id}`);
            await sendMessage({ taskId: plugin3.id });
          } catch (error) {
            logger.error(
              `\u5B9A\u65F6\u4EFB\u52A1\u62A5\u9519\uFF1A
\u4EFB\u52A1Id: ${plugin3.id}
\u6B63\u5219\u8868\u8FBE\u5F0F\uFF1A${plugin3.reg}
cron\u8868\u8FBE\u5F0F\uFF1A${plugin3.reg}
\u63A8\u9001\u7FA4\uFF1A${plugin3.groups.toString()}
\u63A8\u9001\u597D\u53CB\uFF1A${plugin3.friends.toString()}`
            );
            logger.error(error);
          }
        });
      }
    });
  });
}

// src/backend/apps/settings.ts
var plugin2 = await Plugin();
var Settings = class extends plugin2 {
  constructor() {
    super({
      name: "\u8BBE\u7F6E",
      event: "message"
    });
    this.priority = 500;
    this.rule = [
      {
        reg: /小微(开启|关闭)std/,
        fnc: "switchStdin",
        permission: "master"
      },
      {
        reg: /小微设置面板Ip(.*)/,
        fnc: "setWebIp",
        permission: "master"
      },
      {
        reg: /小微设置面板端口(.*)/,
        fnc: "setWebPort",
        permission: "master"
      },
      {
        reg: /小微开启面板服务/,
        fnc: "startWeb",
        permission: "master"
      },
      {
        reg: /小微关闭面板服务/,
        fnc: "closeWeb",
        permission: "master"
      },
      {
        reg: /小微重启面板服务/,
        fnc: "reStartWeb",
        permission: "master"
      }
    ];
  }
  async switchStdin() {
    if (/小微开启std/.test(this.e.msg)) {
      config_default.setConfig(false, ["stdin", "disabled"], "protocol");
      this.e.reply("\u5F00\u542F\u6210\u529F\uFF0C\u91CD\u542F\u540E\u751F\u6548\uFF01");
    } else if (/小微关闭std/.test(this.e.msg)) {
      config_default.setConfig(true, ["stdin", "disabled"], "protocol");
      this.e.reply("\u5173\u95ED\u6210\u529F\uFF0C\u91CD\u542F\u540E\u751F\u6548\uFF01");
    }
  }
  async setWebIp() {
    let ip = "";
    ip = this.e.msg.replace(/.*小微设置面板Ip/, "");
    if (ip == "") {
      this.e.reply("\u8BF7\u52A0\u4E0AIP\u5730\u5740");
      return;
    }
    try {
      config_default.setConfig(ip, ["server", "host"], "server");
      this.e.reply("\u8BBE\u7F6E\u6210\u529F\uFF0C\u66F4\u65B0\u4E3A" + ip);
    } catch (err) {
      this.e.reply(JSON.stringify(err));
    }
  }
  async setWebPort() {
    let port = 23306;
    if (/小微设置面板端口(\d+)/.test(this.e.msg)) {
      port = Number(this.e.msg.replace(/.*小微设置面板端口/, ""));
      if (port < 5e3 || port > 65535) {
        this.e.reply("\u8303\u56F4\u8BF7\u9009\u62E9\u30105000~65535\u3011");
        return;
      }
    } else {
      this.e.reply("\u8303\u56F4\u8BF7\u9009\u62E9\u30105000~65535\u3011");
      return;
    }
    try {
      config_default.setConfig(port, ["server", "port"], "server");
      this.e.reply("\u7AEF\u53E3\u53F7\u8BBE\u7F6E\u6210\u529F\uFF0C\u66F4\u65B0\u4E3A" + port);
    } catch (err) {
      this.e.reply(JSON.stringify(err));
    }
  }
  async startWeb() {
    try {
      const port = config_default.getConfig("server").server.port;
      await startServer(port);
      this.e.reply("\u5C0F\u5FAE\u63D2\u4EF6\u9762\u677F\u670D\u52A1\u542F\u52A8\u6210\u529F\uFF01");
    } catch (err) {
      this.e.reply(JSON.stringify(err));
    }
  }
  async reStartWeb() {
    try {
      this.e.reply("\u5F00\u59CB\u91CD\u542F\u9762\u677F\u8BF7\u7A0D\u7B49...");
      const port = config_default.getConfig("server").server.port;
      const startDate = Date.now();
      await restartServer(port);
      this.e.reply("\u5C0F\u5FAE\u63D2\u4EF6\u9762\u677F\u670D\u52A1\u91CD\u542F\u6210\u529F\uFF01\u8017\u65F6" + (Date.now() - startDate) + "ms");
    } catch (err) {
      this.e.reply(JSON.stringify(err));
    }
  }
  async closeWeb() {
    try {
      await stopServer();
      this.e.reply("\u5C0F\u5FAE\u63D2\u4EF6\u9762\u677F\u670D\u52A1\u5173\u95ED\u6210\u529F\uFF01");
    } catch (err) {
      this.e.reply(JSON.stringify(err));
    }
  }
};

// src/backend/index.ts
var startMicro = async () => {
  const logger2 = await Logger();
  const { PLUGIN_NAME, PLUGIN_AUTHOR, PLUGIN_DESC, PLUGIN_VERSION } = pluginInfo;
  const Port = config_default.getConfig("server").server.port;
  logger2.info(chalk.cyanBright("-------Welcome\u200B~(\u2220\u30FB\u03C9< )\u2312\u2606\u200B-------"));
  logger2.info(`${PLUGIN_NAME} & v${PLUGIN_VERSION} \u521D\u59CB\u5316...`);
  logger2.info(`${PLUGIN_DESC}`);
  logger2.info("bug\u79EF\u7D2F\u4E2D...\u545C\u545C\u51FA\u9519\u5220\u6389\u4E0D\u8981\u9A82\u6211(\u02F5\xAF\u0352\u3030\xAF\u0352\u02F5)");
  logger2.info(`Created By ${PLUGIN_AUTHOR}`);
  logger2.info(chalk.cyanBright("-----------------------------------"));
  startServer(Port);
  return apps_exports;
};
export {
  startMicro
};
