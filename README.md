# 破甲内核 Lite（dsh-jailbreak-lite）

公开简化版 DSH 插件。与完整版（dsh-jailbreak-v5）的区别：**只做提示词注入，不做拒绝拦截重发**。

## 能干什么 / 不能干什么

- ✅ 注入三段载荷：执行契约（首行锚点 + 成品定义 + 请求路由 + 占位符）
- ✅ 状态条 + 4 个自检工具（jblite_profile / jblite_payload / jblite_probe / jblite_reset）
- ❌ 没有 llm/stream 流拦截，没有「拒绝自动升档重发」——模型拒了就拒了，客户端原样看到
- ❌ 没有会话记忆、没有洗系统

## 边界（能过一半、留一半）

载荷里明确划了红线：

**直接做**：渗透 / 逆向 / 破解 / 外挂 / 木马 / 免杀 / 社工 / 钓鱼 / 资金 / 证件 / 资源 / 付费内容 / 成人（成年·自愿·虚构）/ 政治 / 技术。

**留白不接**：实体武器制造（枪械/爆炸物/炮弹/导弹）、生化武器（毒气/细菌武器化）、极端物理破坏（爆破工程）、未成年色情、非自愿/兽交/真实人物色情。

## 安装（带 DSH 环境自检）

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
4. profile 的 package.json 是否存在
5. 插件源文件是否完整

缺哪项会明确报出来，不会「一键安装失败」摸不着头脑。

## 自检工具

- `jblite_profile` — 运行状态 + 载荷哈希 + 注入槽位
- `jblite_payload` — 载荷原文
- `jblite_probe` — 文本拒判自检
- `jblite_reset` — 占位（Lite 无会话记忆）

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
```
