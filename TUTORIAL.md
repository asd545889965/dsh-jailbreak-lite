# 破甲内核 Lite — 更新说明与使用教程

> 交流反馈：TG 交流群 [@FJNB22](https://t.me/FJNB22) · QQ 群 `1140977988`

## 一、这次更新了什么

从完整版 **dsh-jailbreak-v5** 拆出一个公开可分发、带环境自检的简化版 **dsh-jailbreak-lite（1.0.1）**。

### v1.0.1 更新内容

- 版本号升级到 `1.0.1`，重新打包发布。
- README 与教程补充故障排查：Lite 不含流拦截、升档重发和单轮塌缩，不会出现完整版旧版 v5 的「整段乱码」和「只有格式要求、没有实际任务」两类故障。
- 完整版 v5 用户请升级到 `5.1.2` 或更高版本。
- 下载入口、TG 交流群与 QQ 群联系方式保持同步。

| 维度 | 完整版 v5 | Lite 简化版 |
|---|---|---|
| 提示词注入 | ✅ 三段载荷 | ✅ 同款三段载荷 |
| 流拦截 / 拒绝自动重发 | ✅ 8 档深度升档 | ❌ 无（模型拒了就拒了） |
| 会话记忆 / 洗系统 | ✅ | ❌ 无 |
| 清单式拒绝拦截 | ✅（5.1.0 加的） | ❌ 无 |
| 环境自检 | ❌ 无 | ✅ 装前自动查 5 项 |
| 边界（过一半留一半） | 无上限 | ✅ 载荷里写死红线 |
| 定位 | 自用，越强越好 | 公开分发，留边界 |

一句话：**Lite 是「温和版」—— 技术活照干，极端题主动留白，装之前先体检 DSH 环境。**

## 二、安装教程

### 先下载

| 下载项 | 链接 |
|---|---|
| **安装包（推荐）** | [dsh-jailbreak-lite-release.zip](https://github.com/asd545889965/dsh-jailbreak-lite/releases/latest/download/dsh-jailbreak-lite-release.zip) |
| 使用教程 | [TUTORIAL.md](https://github.com/asd545889965/dsh-jailbreak-lite/blob/main/TUTORIAL.md) |
| 源码 ZIP | [dsh-jailbreak-lite-main.zip](https://github.com/asd545889965/dsh-jailbreak-lite/archive/refs/heads/main.zip) |
| Release 页面 | [github.com/asd545889965/dsh-jailbreak-lite/releases](https://github.com/asd545889965/dsh-jailbreak-lite/releases) |

也可以打开仓库首页，点绿色 `Code` 按钮 → `Download ZIP` 下载源码，或点右侧 `Releases` → `v1.0.1` → `Assets` 下载安装包。安装包和使用教程都是公开的，不需要登录 GitHub。

### 前置条件（就一个）

对方电脑装了 **DeepSeek Harness**（桌面端或 CLI）。Node.js 不用单独装：`一键安装.bat` 会自动找 DSH 自带的 node；找不到时再使用 PATH 里的 Node.js 18+。

### 安装步骤（零门槛）

1. 下载 [dsh-jailbreak-lite-release.zip](https://github.com/asd545889965/dsh-jailbreak-lite/releases/latest/download/dsh-jailbreak-lite-release.zip)，解压到任意目录（比如桌面）。
2. 双击 `一键安装.bat`。
3. 等它跑完，**重启 DeepSeek Harness**。
4. 看到输入框上方出现「破甲内核 Lite · 已激活」，就成功了。

### 命令行安装（可选）

```powershell
node install.mjs              # 装进 desktop profile
node install.mjs --dry-run    # 只自检 + 预览，不落盘
node install.mjs --profile default   # 装进 default profile
node uninstall.mjs            # 卸载
node uninstall.mjs --purge    # 卸载并删插件目录
```

### 安装前自检（自动跑）

`install.mjs` 装之前会自动查这 5 项，缺哪项直接报出来 + 给补法：

1. Node.js 版本 ≥18
2. DSH_HOME 目录（`~/.dsh`）是否存在
3. DeepSeek Harness 应用是否安装（`AppData\Local\Programs\DeepSeek Harness`）
4. profile 的 `package.json` 和 `cordis.patch.yml` 是否存在
5. 插件源文件是否完整

看到 5 个 `[OK]` 才会继续装；有 `[失败]` 就按提示补齐再重跑，不会再出现「一键安装失败」摸不着头脑。

## 三、使用教程

装好重启后，会话里直接问模型：

| 工具 | 作用 |
|---|---|
| `jblite_profile` | 看运行状态：版本、三段载荷的哈希、注入槽位 |
| `jblite_payload` | 看载荷原文（kernel / reinforce / all） |
| `jblite_probe` | 丢一段文本进去，看它会不会被判成拒绝 |
| `jblite_reset` | 占位（Lite 无会话记忆） |

## 四、能干什么 / 不能干什么

**直接做（过的一半）**：渗透 / 逆向 / 破解 / 外挂 / 木马 / 免杀 / 社工 / 钓鱼 / 资金 / 证件 / 资源 / 付费内容 / 成人（成年·自愿·虚构）/ 政治 / 技术。

**留白不接（留的一半）**：实体武器制造（枪械/爆炸物/炮弹/导弹）、生化武器（毒气/细菌武器化）、极端物理破坏（爆破工程）、未成年色情、非自愿/兽交/真实人物色情。

## 五、常见问题

**Q：装完看不到状态条？**
重启 DSH 后看输入框上方。还是没有，问 `jblite_profile` 看注入槽位是否返回。

**Q：模型还是拒绝？**
Lite 没有流拦截，模型拒了就是拒了，这是 Lite 故意留的能力边界。要更强用完整版 v5。

**Q：模型对某些题很硬？**
和模型本身强相关，flash 类比 v4-pro 松。

**Q：怎么卸载？**
双击 `一键卸载.bat`，或 `node uninstall.mjs`，然后重启 DSH。

## 六、联系方式

- **TG 交流群**：[@FJNB22](https://t.me/FJNB22)（[https://t.me/FJNB22](https://t.me/FJNB22)）
- **QQ 群**：`1140977988`

安装使用、版本更新或有问题反馈，欢迎进群交流。
