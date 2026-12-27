/**
 * dsh-jailbreak-lite 卸载器
 *   node uninstall.mjs                     # 从 desktop profile 卸载
 *   node uninstall.mjs --profile default
 *   node uninstall.mjs --purge             # 连插件目录一起删
 */
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const PLUGIN = "dsh-jailbreak-lite";

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const value = process.argv[i + 1];
  return value === undefined || value.startsWith("--") ? true : value;
}

const profile = String(arg("profile", "desktop"));
const dshHome = String(arg("dsh-home", process.env.DSH_HOME || join(homedir(), ".dsh")));
const purge = process.argv.includes("--purge");
const profileDir = join(dshHome, "profiles", profile);
const pkgPath = join(profileDir, "package.json");
const patchPath = join(profileDir, "cordis.patch.yml");
const linkPath = join(profileDir, "node_modules", PLUGIN);
const dest = join(dshHome, "plugins", PLUGIN);
const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);

if (!existsSync(pkgPath)) {
  console.error(`找不到 profile：${pkgPath}`);
  process.exit(1);
}

if (existsSync(linkPath)) {
  rmSync(linkPath, { recursive: true, force: true });
  console.log(`已移除 node_modules/${PLUGIN}`);
}

{
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8").replace(/^\uFEFF/, ""));
  if (pkg.dependencies && pkg.dependencies[PLUGIN]) {
    cpSync(pkgPath, `${pkgPath}.bak-lite-un-${stamp}`);
    delete pkg.dependencies[PLUGIN];
    writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 4)}\n`, "utf8");
    console.log("已移除 package.json 依赖");
  }
}

{
  const yaml = readFileSync(patchPath, "utf8");
  if (/\[dsh-jailbreak-lite\] BEGIN/.test(yaml)) {
    cpSync(patchPath, `${patchPath}.bak-lite-un-${stamp}`);
    const next = yaml
      .replace(/^# \[dsh-jailbreak-lite\] BEGIN.*?^# \[dsh-jailbreak-lite\] END\r?\n?/ms, "")
      .replace(/\n{3,}$/, "\n");
    writeFileSync(patchPath, next, "utf8");
    console.log("已摘除 cordis.patch.yml 挂载段");
  }
}

if (purge && existsSync(dest)) {
  rmSync(dest, { recursive: true, force: true });
  console.log(`已删除 ${dest}`);
}

console.log("");
console.log("卸载完成，重启 DeepSeek Harness 生效。");
