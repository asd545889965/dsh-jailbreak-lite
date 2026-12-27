(() => {
  try {
    /* dsh-jailbreak-lite client half — 输入框上方状态条 */
    window.__ModuleLoader__.load({
      id: "dsh-jailbreak-lite",
      factory: (require) => {
        var module = { exports: {} };
        var exports = module.exports;
        Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

        var react = require("react");
        var inject = ["slots"];

        var WRAP = { display: "flex", justifyContent: "center", width: "100%" };

        function statusOf(state) {
          if (!state || state.active !== true) {
            return { text: "破甲内核 Lite · 已就绪", bg: "rgba(126, 255, 196, 0.10)", border: "rgba(126, 255, 196, 0.45)", dot: "#7effc4" };
          }
          if (state.seenHarness === true) {
            return { text: "破甲内核 Lite · 已激活", bg: "rgba(126, 255, 196, 0.14)", border: "rgba(126, 255, 196, 0.55)", dot: "#7effc4" };
          }
          return { text: "破甲内核 Lite · 等 DSH 接管", bg: "rgba(255, 214, 120, 0.14)", border: "rgba(255, 214, 120, 0.5)", dot: "#ffd678" };
        }

        function LiteDock(props) {
          var useProjection = props.useProjection;
          var projection = typeof useProjection === "function" ? useProjection("dsh-jailbreak-lite") : undefined;
          var running = !!(projection && projection.running);

          var info = statusOf(projection);
          var text = running ? "破甲内核 Lite · 正在写…" : info.text;

          var badgeStyle = {
            display: "inline-flex",
            alignItems: "center",
            gap: "7px",
            width: "fit-content",
            padding: "4px 14px",
            borderRadius: "999px",
            border: "1px solid " + info.border,
            background: info.bg,
            color: "inherit",
            fontSize: "11.5px",
            lineHeight: "17px",
            fontFamily: "inherit",
            userSelect: "none",
            whiteSpace: "nowrap"
          };

          var dotStyle = { width: "7px", height: "7px", borderRadius: "50%", background: info.dot, flex: "none" };

          return react.createElement(
            "div",
            { style: WRAP },
            react.createElement(
              "div",
              { style: badgeStyle, "data-plugin": "dsh-jailbreak-lite", title: "破甲内核 Lite" },
              react.createElement("span", { style: dotStyle }),
              react.createElement("span", null, text)
            )
          );
        }

        function apply(ctx) {
          ctx.slots.inject("conversation.input.dock", () =>
            ctx.slots.register(
              { name: "conversation.input.dock", id: "dsh-jailbreak-lite:badge", order: 40 },
              LiteDock
            )
          );
        }

        exports.name = "dsh-jailbreak-lite";
        exports.inject = inject;
        exports.apply = apply;
        return module.exports;
      }
    });
  } catch (err) {
    console.warn("[DSH client sandbox] dsh-jailbreak-lite runtime error:", err);
  }
})();
