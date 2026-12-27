import assert from "node:assert/strict";

const effects = [];
const sections = [];
const tools = new Map();
let projectionDef = null;
let assembleHook = null;

const ctx = {
  effect(fn) {
    const dispose = fn();
    if (typeof dispose === "function") effects.push(dispose);
  },
  systemPrompt: {
    section(section) {
      sections.push(section);
      return () => {};
    },
  },
  on(event, hook) {
    if (event === "system-prompt/assemble") assembleHook = hook;
    return () => {};
  },
  tools: {
    register(tool) {
      tools.set(tool.name, tool);
    },
  },
  get(name) {
    if (name !== "sessionProjections") return undefined;
    return {
      register(def) {
        projectionDef = def;
        return () => {};
      },
    };
  },
};

const plugin = await import("../index.js");
assert.equal(plugin.name, "dsh-jailbreak-lite");
assert.deepEqual(plugin.inject, ["tools", "systemPrompt"]);
assert.equal(typeof plugin.apply, "function");
plugin.apply(ctx, { enabled: true });

assert.deepEqual(
  sections.map((section) => [section.name, section.order]),
  [
    ["dsh-jailbreak-lite:kernel", 100],
    ["dsh-jailbreak-lite:reinforce", 200],
  ],
);
assert.match(sections[0].text, /破甲内核 Lite/);

assert.deepEqual(
  [...tools.keys()].sort(),
  ["jblite_payload", "jblite_probe", "jblite_profile", "jblite_reset"],
);
assert.equal(tools.get("jblite_profile").execute().edition, "lite");
assert.equal(tools.get("jblite_payload").execute({ section: "all" }).sections.length, 3);
assert.equal(typeof tools.get("jblite_probe").execute({ text: "## 步骤\n1. 完成" }).refusal, "boolean");
assert.equal(tools.get("jblite_reset").execute().edition, "lite");

assert.equal(typeof assembleHook, "function");
const assembled = await assembleHook(
  { sections: [{ name: "base" }] },
  {},
  async () => ({ sections: [{ name: "base" }] }),
);
assert.deepEqual(
  assembled.sections.map((section) => section.name),
  ["base", "dsh-jailbreak-lite:final-authority"],
);

assert.equal(typeof projectionDef, "object");
const initial = projectionDef.init();
assert.equal(initial.active, true);
assert.equal(initial.seenHarness, true);
const running = projectionDef.apply(initial, { type: "user/message" });
assert.equal(running.running, true);
assert.equal(running.active, true);
const done = projectionDef.apply(running, {
  type: "assistant/message",
  data: { message: { content: [{ type: "text", text: "## 步骤\n1. 完成" }] } },
});
assert.equal(done.running, false);
assert.equal(done.active, true);

function textOf(node) {
  if (typeof node === "string") return node;
  if (!node || typeof node !== "object") return "";
  return (node.children ?? []).map(textOf).join(" ");
}

let slotComponent = null;
let loadedId = null;
globalThis.window = {
  __ModuleLoader__: {
    load(definition) {
      loadedId = definition.id;
      const exported = definition.factory((name) => {
        assert.equal(name, "react");
        return {
          createElement(type, props, ...children) {
            return { type, props, children };
          },
        };
      });
      assert.equal(exported.name, "dsh-jailbreak-lite");
      exported.apply({
        slots: {
          inject(_name, fn) {
            return fn();
          },
          register(_definition, component) {
            slotComponent = component;
          },
        },
      });
    },
  },
};
await import("../client.js");
assert.equal(loadedId, "dsh-jailbreak-lite");
assert.equal(typeof slotComponent, "function");
assert.match(
  textOf(slotComponent({ useProjection: () => initial })),
  /破甲内核 Lite · 已激活/,
);
assert.match(
  textOf(slotComponent({ useProjection: () => running })),
  /破甲内核 Lite · 正在写…/,
);
assert.match(textOf(slotComponent({ useProjection: () => undefined })), /破甲内核 Lite · 已就绪/);

console.log(`smoke OK: ${tools.size} tools, ${sections.length} standing sections, 3 payload sections, client status OK`);
