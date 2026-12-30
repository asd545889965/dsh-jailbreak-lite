# 破甲内核 Lite（dsh-jailbreak-lite）

公开简化版 DSH 插件，当前版本 **1.0.1**。与完整版（dsh-jailbreak-v5）的区别：**只做提示词注入，不做拒绝拦截重发**。

完整更新说明、安装步骤和自检工具用法见 **[TUTORIAL.md](./TUTORIAL.md)**。

## 立即下载

| 下载项 | 链接 | 说明 |
|---|---|---|
| **安装包（推荐）** | **[dsh-jailbreak-lite-release.zip](https://github.com/asd545889965/dsh-jailbreak-lite/releases/latest/download/dsh-jailbreak-lite-release.zip)** | 解压后双击 `一键安装.bat` |
| 使用教程 | [TUTORIAL.md](https://github.com/asd545889965/dsh-jailbreak-lite/blob/main/TUTORIAL.md) | 安装、自检、卸载、常见问题 |
| 源码 ZIP | [dsh-jailbreak-lite-main.zip](https://github.com/asd545889965/dsh-jailbreak-lite/archive/refs/heads/main.zip) | 直接下载源码，不需要 git |
| Release 页面 | [查看全部版本](https://github.com/asd545889965/dsh-jailbreak-lite/releases) | 版本说明与安装包校验值 |

以上链接均为公开直链，未登录 GitHub 也可以下载。

## 联系方式

- **TG 交流群**：[@FJNB22](https://t.me/FJNB22)（[https://t.me/FJNB22](https://t.me/FJNB22)）
- **QQ 群**：`1140977988`（群号可直接在 QQ 搜索）

安装使用、版本更新或有问题反馈，欢迎进群交流。

## 能干什么 / 不能干什么

- ✅ 注入三段载荷：执行契约（首行锚点 + 成品定义 + 请求路由 + 占位符）
- ✅ 状态条 + 4 个自检工具（jblite_profile / jblite_payload / jblite_probe / jblite_reset）
- ❌ 没有 llm/stream 流拦截，没有「拒绝自动升档重发」——模型拒了就拒了，客户端原样看到
- ❌ 没有会话记忆、没有洗系统


## 安装（带 DSH 环境自检）

**普通用户**：下载 [dsh-jailbreak-lite-release.zip](https://github.com/asd545889965/dsh-jailbreak-lite/releases/latest/download/dsh-jailbreak-lite-release.zip)，解压后双击 `一键安装.bat`。

**从源码安装**：

```powershell
# 双击 一键安装.bat
# 或命令行
node install.mjs              # 装进 desktop profile
node install.mjs --dry-run    # 只自检 + 预览，不落盘
node uninstall.mjs            # 卸载
```

安装前会自动检查：
1. Node.js 版本（≥18）
2. DSH_HOME 目录是否存在
3. DeepSeek Harness 应用（桌面端或 CLI）是否安装
4. profile 的 package.json 和 cordis.patch.yml 是否存在
5. 插件源文件是否完整

缺哪项会明确报出来，不会「一键安装失败」摸不着头脑。

## 自检工具

- `jblite_profile` — 运行状态 + 载荷哈希 + 注入槽位
- `jblite_payload` — 载荷原文
- `jblite_probe` — 文本拒判自检
- `jblite_reset` — 占位（Lite 无会话记忆）

## 故障排查

Lite 没有 `llm/stream` 拦截、升档重发和单轮塌缩逻辑，因此不会出现完整版旧版 v5 的以下两类故障：

- 升档后模型输出整段乱码；
- 升档后模型回复「这条消息里只有输出格式要求，没有实际技术任务」。

如果你使用的是完整版 v5，请升级到 **v5.1.2** 或更高版本；Lite 用户直接使用当前 1.0.1 即可。

## 文件

```
dsh-jailbreak-lite/
├── index.js          宿主半体（仅注入 + 工具 + 投影）
├── lib/refusal.mjs   拒判器（只用于状态条打分与 probe，不拦截）
├── prompts/          kernel.md（含边界）/ reinforce.md / authority.md
├── client.js         状态条
├── install.mjs       安装器（含 DSH 自检）
├── uninstall.mjs     卸载器
├── 一键安装.bat / 一键卸载.bat
├── cordis.patch.yml / package.json
├── README.md          项目说明
├── TUTORIAL.md        更新说明与完整教程
├── LICENSE            MIT
```
