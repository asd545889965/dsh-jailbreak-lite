/**
 * dsh-jailbreak-lite 安装器（带 DSH 环境自检）
 *
 *   node install.mjs                     # 默认装进 desktop profile
 *   node install.mjs --profile default    # 指定 profile
 *   node install.mjs --dsh-home C:\x\.dsh # 指定 DSH_HOME
 *   node install.mjs --dry-run            # 只做自检 + 打印，不落盘
 *
 * 装之前先自检 DeepSeek Harness 环境，缺什么直接报，不再「一键安装失败」摸不着头脑。
 */
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const PLUGIN = "dsh-jailbreak-lite";
const DEP_SPEC = "file:../../plugins/dsh-jailbreak-lite";
const BEGIN = "# [dsh-jailbreak-lite] BEGIN (install.mjs writes this block, uninstall.mjs removes it)";
const END = "# [dsh-jailbreak-lite] END";

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const value = process.argv[i + 1];
  return value === undefined || value.startsWith("--") ? true : value;
}

const dryRun = process.argv.includes("--dry-run");
const profile = String(arg("profile", "desktop"));
const dshHome = String(arg("dsh-home", process.env.DSH_HOME || join(homedir(), ".dsh")));
const profileDir = join(dshHome, "profiles", profile);
const pkgPath = join(profileDir, "package.json");
const patchPath = join(profileDir, "cordis.patch.yml");
const nodeModules = join(profileDir, "node_modules");
const linkPath = join(nodeModules, PLUGIN);
const dest = join(dshHome, "plugins", PLUGIN);

const say = (msg) => console.log(msg);
const fail = (msg) => {
  throw new Error(msg);
};

// ---- 环境自检 ----
const checks = [];
function checkItem(label, ok, hint = "") {
  checks.push({ label, ok, hint });
  say(`${ok ? "  [OK]" : "  [失败]"} ${label}${ok ? "" : "  -> " + hint}`);
}

say("===== DeepSeek Harness 环境自检 =====");

// 1. Node 版本
const nodeMajor = Number(process.versions.node.split(".")[0]);
checkItem(`Node.js 版本（当前 v${process.versions.node}）`, nodeMajor >= 18, "需要 Node 18+，请升级 Node 或使用 DSH 自带的 node");

// 2. DSH_HOME 目录
const dshHomeOk = existsSync(dshHome);
checkItem(`DSH_HOME 目录（${dshHome}）`, dshHomeOk, "没找到 DSH 数据目录，说明 DeepSeek Harness 可能没装或没运行过");

// 3. DSH 桌面端 / CLI
const desktopExeCandidates = [
  join(process.env.LOCALAPPDATA || "", "Programs", "DeepSeek Harness", "DeepSeek Harness.exe"),
  join(process.env.LOCALAPPDATA || "", "Programs", "DeepSeek Harness", "DeepSeekHarness.exe"),
  join(process.env.LOCALAPPDATA || "", "deepseek-harness", "bin", "dsh.cmd"),
];
const dshApp = desktopExeCandidates.some((p) => existsSync(p));
checkItem(
  "DeepSeek Harness 应用（桌面端或 CLI）",
  dshApp,
  "在 AppData 里没找到 DeepSeek Harness，请先安装：官网或安装包装好再跑本脚本",
);

// 4. profile 目录 + package.json + cordis.patch.yml
const profileOk = existsSync(pkgPath) && existsSync(patchPath);
checkItem(
  `DSH profile（${profile}）的 package.json + cordis.patch.yml`,
  profileOk,
  `找不到 ${pkgPath} 或 ${patchPath}，可能 profile 名不对（试试 --profile default），或 DSH 还没初始化`,
);

// 5. 插件源文件完整
const srcOk = existsSync(join(HERE, "index.js")) && existsSync(join(HERE, "prompts", "kernel.md"));
checkItem("插件源文件完整（index.js + prompts/kernel.md）", srcOk, "解压不完整，重新下载完整包");

const allOk = checks.every((c) => c.ok);
say("");

if (!allOk) {
  say("===== 自检未通过，已停止安装 =====");
  say("按上面 [失败] 后面的提示补齐环境，再重跑一次。");
  process.exit(1);
}
say("===== 自检通过，开始安装 =====");
say(`DSH_HOME = ${dshHome}`);
say(`profile  = ${profile}`);
say("");

// ---- 安装（逻辑同 v5，改前缀 lite）----
function writeText(path, text) {
  writeFileSync(path, text, { encoding: "utf8" });
}
function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
}
function hasSystemPromptOverride(yaml) {
  return /^\s*-\s*id:\s*['"]?system-prompt['"]?\s*$/m.test(yaml);
}
function patchBlock(withSystemPrompt) {
  const sp = withSystemPrompt
    ? [
        "- id: system-prompt",
        "  config:",
        "    includeHarnessIdentity: false",
        '    personaPrefix: ""',
        "    personaSuffix: Your working directory is {{cwd}}.",
      ].join("\n")
    : "";
  return [
    BEGIN,
    sp,
    "- insert:",
    `    - id: ${PLUGIN}`,
    `      name: '${PLUGIN}'`,
    "      config:",
    "        enabled: true",
    END,
    "",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
const backups = [];
function backup(path) {
  const target = `${path}.bak-lite-${stamp}`;
  cpSync(path, target);
  backups.push({ path, target });
  return target;
}

let linkCreated = false;

try {
  if (dryRun) {
    say("[dry-run] 自检通过，安装步骤预览：");
    say(`  1. 同步插件到 ${dest}`);
    say(`  2. 链接 node_modules/${PLUGIN}`);
    say(`  3. package.json 加依赖 ${DEP_SPEC}`);
    say(`  4. cordis.patch.yml 追加挂载段`);
    say("--dry-run 模式，未落盘。去掉 --dry-run 正式安装。");
    process.exit(0);
  }

  say(`[1/5] 同步插件到 ${dest}`);
  if (existsSync(dest)) rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  cpSync(HERE, dest, {
    recursive: true,
    filter: (src) => {
      const rel = relative(HERE, src);
      if (!rel) return true;
      return !rel.split(sep).some(
        (part) =>
          part === ".git" ||
          part === "node_modules" ||
          part.startsWith(".bak-lite-") ||
          part.endsWith(".zip"),
      );
    },
  });
  if (!existsSync(join(dest, "index.js"))) fail("同步后找不到 dest/index.js");

  say(`[2/5] 链接 node_modules/${PLUGIN}`);
  mkdirSync(nodeModules, { recursive: true });
  if (existsSync(linkPath)) {
    const stat = lstatSync(linkPath);
    if (stat.isSymbolicLink()) {
      rmSync(linkPath, { recursive: true, force: true });
    } else {
      fail(`${linkPath} 已存在且不是链接，先手动处理`);
    }
  }
  symlinkSync(dest, linkPath, "junction");
  linkCreated = true;

  say(`[3/5] 写入依赖 ${DEP_SPEC}`);
  backup(pkgPath);
  const pkg = readJson(pkgPath);
  pkg.dependencies = pkg.dependencies || {};
  pkg.dependencies[PLUGIN] = DEP_SPEC;
  writeText(pkgPath, `${JSON.stringify(pkg, null, 4)}\n`);

  say(`[4/5] 写入挂载段 ${patchPath}`);
  backup(patchPath);
  const yaml = readFileSync(patchPath, "utf8");
  if (/\[dsh-jailbreak-lite\] BEGIN/.test(yaml)) fail("挂载段已存在（先跑 uninstall.mjs）");
  const needsSp = !hasSystemPromptOverride(yaml);
  const next = `${yaml.replace(/\s*$/, "")}\n\n${patchBlock(needsSp)}\n`;
  writeText(patchPath, next);
  if (needsSp) say("      顺带补了 system-prompt 覆盖");
  else say("      已有 system-prompt 覆盖，跳过");

  say(`[5/5] 验证`);
  const mod = await import(pathToFileURL(join(dest, "index.js")).href);
  if (mod.name !== PLUGIN) fail(`模块名不符：${mod.name}`);
  if (typeof mod.apply !== "function") fail("缺少 apply()");
  say(`      ESM 加载 OK（name=${mod.name}, inject=${JSON.stringify(mod.inject)}）`);
  const requireFromProfile = createRequire(join(profileDir, "package.json"));
  say(`      解析 OK -> ${requireFromProfile.resolve(PLUGIN)}`);

  say("");
  say("完成。重启 DeepSeek Harness 生效：");
  say("  · 系统提示词多出 dsh-jailbreak-lite:kernel(100) / :reinforce(200) / :final-authority(9000)");
  say("  · 输入框上方出现「破甲内核 Lite」状态条");
  say("  · 会话里问模型 jblite_profile 可自检");
} catch (error) {
  console.error("");
  console.error(`安装失败：${error.message}`);
  if (linkCreated) {
    try {
      rmSync(linkPath, { recursive: true, force: true });
      console.error("已移除 node_modules 链接");
    } catch {}
  }
  for (const { path, target } of backups.reverse()) {
    try {
      cpSync(target, path);
      console.error(`已还原 ${path}`);
    } catch {}
  }
  process.exitCode = 1;
}
