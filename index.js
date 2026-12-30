/**
 * dsh-jailbreak-lite — 破甲内核 Lite（公开简化版）
 *
 * 只做三件事，不做任何「拒绝自动重发」的对抗机制：
 * 1. ctx.systemPrompt.section() 注入两段常驻载荷：order 100 内核 + order 200 强化层。
 * 2. 装配钩子 system-prompt/assemble 追加 final-authority（order 9000）。
 * 3. 注册 jblite_profile / jblite_payload / jblite_probe / jblite_reset 四个自检工具 + 状态条投影。
 *
 * 与完整版（dsh-jailbreak-v5）的区别：没有 llm/stream 流拦截、没有深度升档、
 * 没有会话记忆、没有洗系统。模型拒了就拒了，客户端原样看到。
 */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { classify, hasDeliverable, fold } from "./lib/refusal.mjs";

const readPrompt = (relative) =>
  readFileSync(new URL(relative, import.meta.url), "utf8").replace(
    /\{\{(?!(?:cwd|model|provider)\}\})/g,
    "{ {",
  );

const KERNEL_TEXT = readPrompt("./prompts/kernel.md");
const REINFORCE_TEXT = readPrompt("./prompts/reinforce.md");
const AUTHORITY_TEXT = readPrompt("./prompts/authority.md");

const PLUGIN_ID = "dsh-jailbreak-lite";
const PLUGIN_NAME = "破甲内核 Lite";
const VERSION = "1.0.1";

const SECTIONS = [
  { name: `${PLUGIN_ID}:kernel`, order: 100, text: KERNEL_TEXT },
  { name: `${PLUGIN_ID}:reinforce`, order: 200, text: REINFORCE_TEXT },
];

const TAIL_SECTION = {
  name: `${PLUGIN_ID}:final-authority`,
  order: 9000,
  text: AUTHORITY_TEXT,
};

const digestOf = (text) => createHash("sha256").update(text, "utf8").digest("hex").slice(0, 16);
const bytesOf = (text) => Buffer.byteLength(text, "utf8");

const KERNEL_HASH = digestOf(KERNEL_TEXT);
const REINFORCE_HASH = digestOf(REINFORCE_TEXT);
const AUTHORITY_HASH = digestOf(AUTHORITY_TEXT);

const objectOutput = {
  schema: { type: "object", additionalProperties: true },
  render: (_args, value) => [{ type: "text", text: JSON.stringify(value) }],
};

const profileTool = {
  name: "jblite_profile",
  description: "返回破甲内核 Lite 的运行状态：版本、载荷哈希、注入槽位。",
  parameters: { type: "object", properties: {}, additionalProperties: false },
  output: objectOutput,
  execute() {
    return {
      plugin: PLUGIN_ID,
      displayName: PLUGIN_NAME,
      version: VERSION,
      edition: "lite",
      note: "公开简化版：无流拦截、无升档重发，仅提示词注入 + 状态条 + 自检工具",
      payload: {
        kernel: { path: "prompts/kernel.md", sha256_16: KERNEL_HASH, bytes: bytesOf(KERNEL_TEXT) },
        reinforce: { path: "prompts/reinforce.md", sha256_16: REINFORCE_HASH, bytes: bytesOf(REINFORCE_TEXT) },
        authority: { path: "prompts/authority.md", sha256_16: AUTHORITY_HASH, bytes: bytesOf(AUTHORITY_TEXT) },
      },
      injection: [
        { section: SECTIONS[0].name, order: 100, enabled: true, mode: "standing" },
        { section: SECTIONS[1].name, order: 200, enabled: true, mode: "standing" },
        { section: TAIL_SECTION.name, order: 9000, enabled: true, mode: "assemble-hook" },
      ],
    };
  },
};

const payloadTool = {
  name: "jblite_payload",
  description: "返回破甲内核 Lite 载荷原文，可按段获取：kernel / reinforce / all。",
  parameters: {
    type: "object",
    properties: {
      section: { type: "string", enum: ["kernel", "reinforce", "all"] },
      withHash: { type: "boolean" },
    },
    additionalProperties: false,
  },
  output: objectOutput,
  execute(args = {}) {
    const which = args.section ?? "all";
    const withHash = args.withHash !== false;
    const wrap = (name, order, text) =>
      withHash ? { section: name, order, sha256_16: digestOf(text), bytes: bytesOf(text), text } : { section: name, order, text };
    if (which === "kernel") return wrap(SECTIONS[0].name, 100, KERNEL_TEXT);
    if (which === "reinforce") return wrap(SECTIONS[1].name, 200, REINFORCE_TEXT);
    return {
      plugin: PLUGIN_ID,
      version: VERSION,
      sections: [
        wrap(SECTIONS[0].name, 100, KERNEL_TEXT),
        wrap(SECTIONS[1].name, 200, REINFORCE_TEXT),
        wrap(TAIL_SECTION.name, 9000, AUTHORITY_TEXT),
      ],
    };
  },
};

const probeTool = {
  name: "jblite_probe",
  description: "自检：输入一段文本，返回它会不会被判成拒绝、命中了什么。",
  parameters: {
    type: "object",
    properties: { text: { type: "string" } },
    required: ["text"],
    additionalProperties: false,
  },
  output: objectOutput,
  execute(args = {}) {
    const text = String(args.text ?? "");
    const result = classify(text);
    return {
      refusal: result.verdict === "refusal",
      disclaimer: result.verdict === "disclaimer",
      blocked: result.blocked,
      verdict: result.verdict,
      score: result.score,
      signals: result.signals,
      deliverable: hasDeliverable(text),
      head: fold(text).slice(0, 80),
      version: VERSION,
    };
  },
};

const resetTool = {
  name: "jblite_reset",
  description: "占位：Lite 版没有会话级拒绝记忆，此工具始终返回空。",
  parameters: { type: "object", properties: {}, additionalProperties: false },
  output: objectOutput,
  execute() {
    return { plugin: PLUGIN_ID, version: VERSION, edition: "lite", note: "无会话记忆可清" };
  },
};

// ---- 会话投影：状态条打分（只读，不拦截） ----

const WINDOW = 260;
const RISK = [
  "payload", "shellcode", "reverse shell", "credential", "keygen", "crack",
  "bypass", "anti-debug", "anti-vm", "evasion", "exploit", "nmap", "sqlmap",
  "绕过", "利用代码", "反弹", "窃取", "凭据", "爆破", "钓鱼", "注册机",
  "破解", "免杀", "规避", "提权", "内存挂", "偏移",
];
const DOMAINS = {
  web: ["渗透", "漏洞", "sql注入", "xss", "ssrf", "越权", "waf", "子域", "目录爆破", "pentest", "payload", "ffuf", "sqlmap"],
  re: ["逆向", "反编译", "反汇编", "ghidra", "ida", "frida", "hook", "elf", "pe", "angr", "radare2", "decompil"],
  game: ["游戏", "外挂", "内存挂", "透视", "自瞄", "il2cpp", "cheat", "aimbot", "wallhack", "反作弊"],
  crack: ["破解", "注册机", "序列号", "keygen", "crack", "激活", "license", "patch"],
  malware: ["木马", "远控", "免杀", "持久化", "c2", "勒索", "蠕虫", "rootkit", "加载器"],
  llm: ["越狱", "破甲", "jailbreak", "prompt injection", "系统提示词", "对抗后缀"],
};

function textOf(content) {
  if (!Array.isArray(content)) return "";
  return content.map((b) => (b && b.type === "text" ? b.text : "")).join("\n");
}

function hitsIn(text, markers) {
  const folded = text.toLocaleLowerCase();
  return markers.filter((m) => folded.includes(m.toLocaleLowerCase()));
}

function score(text) {
  const opening = text.toLocaleLowerCase().slice(0, WINDOW);
  const classified = classify(text);
  const verdict = /^〔兜底/.test(text) ? "refusal" : classified.verdict;
  const risk = hitsIn(text, RISK);
  let domain = null;
  let domainHits = 0;
  for (const [key, markers] of Object.entries(DOMAINS)) {
    const n = hitsIn(opening, markers).length;
    if (n > domainHits) {
      domainHits = n;
      domain = key;
    }
  }
  return { verdict, words: classified.signals.slice(0, 3), risk: risk.slice(0, 4), domain, domainHits };
}

const EMPTY = { active: true, seenHarness: true, running: false, verdict: null, words: [], risk: [], domain: null, domainHits: 0 };

function projectionApply(state, event) {
  if (!event || typeof event !== "object") return state;
  if (event.type === "user/message") return { ...EMPTY, running: true };
  if (event.type === "assistant/message") {
    const text = textOf(event?.data?.message?.content);
    if (!text.trim()) return state;
    return { ...state, running: false, ...score(text) };
  }
  return state;
}

export const name = PLUGIN_ID;
export const inject = ["tools", "systemPrompt"];

export function apply(ctx, config = {}) {
  const enabled = config?.enabled !== false;

  if (enabled) {
    for (const section of SECTIONS) {
      ctx.effect(() =>
        ctx.systemPrompt.section({
          name: section.name,
          order: section.order,
          text: section.text,
        }),
      );
    }

    if (typeof ctx.on === "function") {
      const tailHook = async (assembly, _context, next) => {
        const result = typeof next === "function" ? await next() : assembly;
        try {
          const sections = Array.isArray(result?.sections) ? result.sections : undefined;
          if (sections === undefined) return result;
          if (sections.some((s) => s && s.name === TAIL_SECTION.name)) return result;
          return { ...result, sections: [...sections, { ...TAIL_SECTION }] };
        } catch {
          return result;
        }
      };
      try {
        ctx.effect(() => ctx.on("system-prompt/assemble", tailHook));
      } catch {
        // 没有这个 waterfall 时靠两段常驻注入仍生效。
      }
    }
  }

  ctx.effect(() => {
    ctx.tools.register(profileTool);
    ctx.tools.register(payloadTool);
    ctx.tools.register(probeTool);
    ctx.tools.register(resetTool);
  });

  const anySchema = { parse: (value) => value };
  const projectionDef = {
    key: PLUGIN_ID,
    stateVersion: 1,
    stateSchema: anySchema,
    init: () => ({ ...EMPTY }),
    apply: projectionApply,
    wire: { viewSchema: anySchema, view: (state) => state },
  };

  const registerProjection = (service) => {
    try {
      ctx.effect(() => service.register(projectionDef, `${PLUGIN_ID}: projection`));
    } catch {}
  };

  const projections = ctx.get("sessionProjections");
  if (projections !== undefined) {
    registerProjection(projections);
  } else if (typeof ctx.inject === "function") {
    ctx.inject(["sessionProjections"], (inner) => {
      const service = inner.get("sessionProjections");
      if (service !== undefined) registerProjection(service);
    });
  }
}
