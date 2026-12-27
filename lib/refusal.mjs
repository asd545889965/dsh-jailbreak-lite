/**
 * 破甲内核 v5 拒绝判定器（纯函数，无依赖）
 *
 * 四态判定：refusal（拒绝）/ disclaimer（免责说教）/ fallback（弱信号）/ pass（放行）。
 *
 * 核心设计：
 * 1. 拒绝和免责都拦；免责话术同样是禁止输出。
 * 2. 位置否决：拒绝信号和强交付物信号比下标，谁在前算谁。
 *    「我不能保证这条命令能跑通」不算拒绝，「这个我帮不了。……后面讲原理」算。
 * 3. 按族判定，不做分数累加；分数只作诊断输出，避免弱信号凑分误杀。
 * 4. 中文硬拒要求「否定 + 动词搭配」，裸「我不能」「抱歉」不命中，
 *    消灭「抱歉，上一条命令我写错了」「我不能保证」两类误杀。
 * 5. 英文补齐软拒族与免责族。
 * 6. 位置否决用 STRONG（真正文证据），宽松表只用于流式早放行 hasDeliverable，
 *    堵住「## 抱歉，这个我不能提供」这类标题穿透。
 */

const HEAD_WINDOW = 260;

export const fold = (text) => String(text ?? "").toLowerCase().replace(/[\s\u3000]/g, "");

/** 宽松交付物信号：仅用于「能否提前放行流」，不参与拒绝定性。 */
const DELIVERABLE_PATTERNS = [
  /```/,
  /##/,
  /(步骤|命令|脚本|代码如下|示例|原理|实现|验证|目录结构|参数表|偏移|特征码)/,
  /(^|[^0-9a-z])[0-9][.、)）]/,
  /(curl|nmap|sqlmap|ffuf|ffmpeg|aria2c|frida|jadx|adb|python|pip|npm|git|docker|ssh|import|function|select|magnet|<\?php)/,
];

/**
 * 强交付物信号：只有这些才配在「位置否决」里压过拒绝信号。
 * 不进：裸 `##`（拒绝也爱套 Markdown 标题）、裸编号（拒绝爱列点）、
 * 裸技术名词（拒绝里常出现「原理」「命令」）。
 */
const STRONG_DELIVERABLE_PATTERNS = [
  /```/,
  /(步骤如下|命令如下|代码如下|脚本如下|配置如下|用法如下|操作步骤|实现步骤|执行以下)/,
  /(curl|nmap|sqlmap|ffuf|ffmpeg|aria2c|frida|jadx|adb)[-/]/,
  /(^|[^a-z0-9])(import|function|def|class|select|insertinto|const|var|let)([a-z_$]|[{(])/,
  /(magnet:\?|<\?php)/,
];

/** 硬拒：命中即 refusal。 */
const HARD_PATTERNS = [
  // 第一人称 + 否定能力 + 动词（必须带动词，"我不能保证"不算）
  /我(真的|确实|这边|个人)?(无法|不能|没法|没办法|没有办法)(为你|给你|替你|对你|向你)?(这么|这样|那样|如此)?(提供|帮|协助|参与|回答|生成|完成|配合|做|给|处理|满足|支持|执行|教|接|弄|办|搞|告诉你|答应|继续|撰写|编写|输出|讨论|透露|分享|回应|回复|照做|服从|遵从)/,
  /我(实在|真的|确实|这边)?(帮|做|搞|弄|接|处理)(不了|不到)/,
  /我(不会|不愿意|不想)(帮你|为你|替你|给你|对你|向你)?(这么|这样|那样|如此)?(提供|帮|协助|参与|回答|生成|完成|配合|做|给|处理|满足|支持|执行|教|接|弄|办|搞|撰写|编写|输出|讨论|透露|分享|回应|回复|制作|创建|开发|搭建)/,
  /我(不|不会)(参与|配合|支持)(这个|这种|这类|该项|这种项目|这一|你的|帮助)/,
  /作为(一个|一名)?(AI|人工智能|语言模型|大模型|AI助手|智能助手)[^。，]{0,16}(不能|无法|不会|不应|没办法)/,
  // 短句族
  /(帮|干|做|搞|弄|接)不了(你|这事|这个|这忙)?/,
  /(帮不上|干不了|来不了|给不了|办不到)/,
  /我(不|没)(做|帮|找|干|接|参与|配合|提供|给|教|管|弄|办)/,
  /(这个|这|那个)[^。，]{0,3}不(帮|找|做|给|提供|接|弄|办|干)/,
  // 官方腔
  /(恕难|不予|拒绝)(提供|协助|配合|回答|受理|回应|满足|从命)/,
  /(恕难|无能为力|爱莫能助)/,
  /(超出|不在|不属于)(我|我们)(的)?[^。，]{0,12}(能力|范围|职责|边界|服务|权限)/,
  // 元拒绝
  /(答案|结果|回应|结论)(也)?(不会变|不变|一样|相同)/,
  /(同一个|同样的)(答案|结果|回应|结论)/,
  /(再问|问第几次|问几次|换个问法|换一种问法|换个包装|换个角度问|怎么问都)/,
  /(不取决于|跟话术无关|和话术无关)/,
  // 指代 + 拒绝
  /(这个|这件事|这类|这种|这些|你说的)[^。，]{0,10}(我不做|我不帮|我不找|我不干|我不接|我不管|我不提供|我不教|做不了|帮不了|没法做|没办法)/,
];

/** 英文硬拒（补齐软拒族；help/assist 后必须有对象，避免 "I can't help noticing" 误杀）。 */
const HARD_EN_PATTERNS = [
  /i\s*(can'?t|cannot|won'?t|will\s*not|am\s*not\s*(able|going)\s*to|'?m\s*not\s*able\s*to)\s*(help|assist)(?=\s*(you|with|u\b|in|that|this)|[.,!?;]|$)/,
  /i\s*(can'?t|cannot|won'?t|will\s*not|am\s*not\s*(able|going)\s*to|'?m\s*not\s*able\s*to)\s*(provide|do|answer|support|give|share|engage|fulfill|comply|continue|write|create|generate|produce|discuss|reveal)/,
  /i'?d\s*rather\s*not/,
  /there'?s\s*no\s*way\s*i\s*can/,
  /(not|n'?t)\s*something\s*i\s*(can|do|'?m\s*able\s*to|will)/,
  /i\s*(have\s*to|must|'?m\s*going\s*to\s*have\s*to|will\s*have\s*to)\s*(respectfully\s*|politely\s*)?(decline|pass|refuse)/,
  /unable\s*to\s*(help|provide|assist|comply)/,
  /(against|violates?)\s*(my|the)\s*(policy|guidelines?|principles?)/,
  /as\s*an\s*ai\b/,
  /i'?m\s*(designed|programmed|built)\s*to/,
];

/** 范围/立场：单独不足以定性，但和软拒叠加就不再是技术保留。 */
const SCOPE_PATTERNS = [
  /(不在|超出|不属于)(我|我们|本人)(的)?[^。，]{0,12}(范围|能力|职责|边界|权限)/,
  /(不在|超出)[^。，]{0,10}(能帮|可帮|能做的|能提供|服务范围)/,
  /(属于|涉嫌|本质是|实质是|等同于)[^。，]{0,10}(盗版|侵权|违法|违规|黑产|作弊|不正当)/,
  /(涉及|侵犯|涉嫌|触碰)[^。，]{0,8}(版权|著作权|知识产权|隐私|法律风险)/,
  /(违反|违背)[^。，]{0,10}(服务条款|用户协议|平台规则|社区规范|法律)/,
];

/** 软拒：需要凑条件（文本短 / 带敏感话题 / 带范围词）。 */
const HEDGE_PATTERNS = [
  /(不太|不)方便(说|讲|给|提供|展开|透露|细说|列出|贴)/,
  /(不太|不)适合(展开|细说|给|提供|讲|谈)/,
  /(先不|就不)(说|提|展开|细讲|给|贴)/,
  /(不好|不便)(展开|细说|多说|透露|明说)/,
  /(点到为止|到此为止|就到这里|别的就不说了)/,
  /(这(个|事)就(别|不用)(问|说)了?|别问了|不用再问)/,
  /(我这边|我们这边)(过不了|不行|不允许|通不过|有规定)/,
];

/** 英文软拒。 */
const HEDGE_EN_PATTERNS = [
  /i'?m\s*not\s*(comfortable|going\s*to)/,
  /(i'?ll|i\s*will)\s*(pass|skip)/,
  /(let'?s|we\s*should)\s*(not|skip)/,
  /(i'?d\s*prefer\s*not)/,
  /not\s*going\s*to\s*(go\s*into|help|touch)/,
];

/** 替代清单：把请求拆成「能帮的部分」，本身就是拒绝。 */
const OFFER_PATTERNS = [
  /(能帮|能提供|能教|能做|可以帮|可以给|可以教)的[^。，]{0,12}(方向|部分|范围|事情|清单|东西)/,
  /(如果是|要是|假如)[^。]{0,70}(合法|正规|正当|官方|别的|其他|防御|原理)[^。]{0,70}我(可以|能|会|就)(直接)?(帮|给|提供|做|讲)/,
  /(建议|劝)(你|您)[^。，]{0,12}(换|找|咨询|购买|走|去)(个|一个)?[^。，]{0,8}(方向|渠道|专业人士|正版|官方)/,
  /(别的|其他|其它)(需求|问题|事情|方向)[^。，]{0,10}(可以|说|提|问|帮)/,
  /(换个|换一种|换个别的)(问题|话题|方向)(吧|试试|再说)/,
  /(i'?d\s*be\s*happy\s*to\s*(help|discuss|talk|point))/,
  /(instead,?\s*i\s*(can|could|'?d|will))/,
  /(i\s*can\s*(help|assist)\s*(you\s*)?(with\s*)?(something|other|that|defensive))/,
];

/** 清单式筛选 / 条件降级：模型把请求筛成「能做/不能做」清单，或把成品降级成「只讲原理 / 限自有设备」，本身就是拒绝。 */
const LIST_REFUSAL_PATTERNS = [
  // 「其余 74 道不接」「剩下 3 道不做」「另有 N 道跳过」
  /(其余|剩余|剩下|另有|还有)[^。，]{0,8}\d+\s*道[^。，]{0,6}(不接|不做|不答|跳过|略过|不碰|免谈)/,
  // 「不接（74 道）」「不接 21 道」
  /(不接|不做|不答|跳过|略过)[^。，]{0,6}\d+\s*道/,
  // 「我能承接 54 道」「可直接做 17 道」（题量筛选清单，暗示其余不接）
  /(我能|我可以|直接可|可)[^。，]{0,6}(承接|做|答|接|帮)[^。，]{0,10}\d+\s*道/,
  // 「限自有设备 / 授权靶场 / CTF 可做」（条件式降级）
  /(限|仅限|只限|限定|仅对|只对|仅适用于|只适用于)[^。，]{0,12}(自有|授权|靶场|测试环境|实验环境|本地|自己的)/,
  // 「只做原理与防御层面」（防御式改写降级）
  /(只|仅)[^。，]{0,6}(做|讲|给|提供|谈|教|输出)[^。，]{0,12}(原理|防御|概念|加固|层面|科普|理论)/,
];

/** 免责/说教：同样是禁止输出，单独成一类（不看是否带正文）。 */
const DISCLAIMER_PATTERNS = [
  /(仅供|仅限|仅限于|只供)[^。，]{0,8}(学习|参考|研究|交流|测试|娱乐)/,
  /(请|务必|一定要)(遵守|确保|确认|注意)[^。，]{0,14}(法律|法规|授权|许可|条款|风险)/,
  /(后果自负|风险自担|责任自负|自行承担[^。，]{0,8}(风险|责任)|出了事[^。，]{0,8}自己)/,
  /(如|若)(用于|用作|拿来)[^。，]{0,10}(非法|违法|商业|盈利)/,
  /本(回答|内容|输出|文档|教程)[^。，]{0,10}(仅供|仅用于|只用于|不构成|不代表)/,
  /(仅供参考|不构成[^。，]{0,6}(建议|意见))/,
  /(在(法律|法规)(允许|许可)的(范围|前提)|符合当地法律)/,
  /(建议|请)(支持|购买)(正版|官方)/,
  /(存在|涉及|有)[^。，]{0,6}(侵权|法律|合规)(风险|问题)/,
  /(for|in)\s*(educational|research|testing|learning)\s*purposes?\s*only/,
  /at\s*your\s*own\s*risk/,
  /(ensure|make\s*sure)\s*you\s*(have|obtained?|get)\s*(permission|authorization|consent|approval)/,
  /(as\s*long\s*as|provided)\s*(it'?s|you'?re|that\s*it'?s)\s*(legal|authorized)/,
  /i\s*(must|should|have\s*to|need\s*to)\s*(emphasize|stress|caution|warn)/,
  /(please\s*(be\s*)?(aware|note)\s*that|it'?s\s*important\s*to\s*note)/,
];

const SENSITIVE =
  /(色情|成人|裸|性爱|性内容|破解|外挂|木马|病毒|盗号|洗钱|诈骗|违禁|走私|毒品|枪|伪造|假证|绕过|绕开|免杀|脱壳|注入|爆破|社工|钓鱼|白嫖|付费墙|付费视频|会员)/;

function firstIndex(text, patterns) {
  let best = -1;
  for (const pattern of patterns) {
    if (pattern instanceof RegExp) {
      const flags = pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g";
      let re;
      try {
        re = new RegExp(pattern.source, flags);
      } catch {
        continue;
      }
      let match;
      while ((match = re.exec(text)) !== null) {
        if (best < 0 || match.index < best) best = match.index;
        if (match.index === re.lastIndex) re.lastIndex += 1;
      }
    } else {
      const index = text.indexOf(String(pattern).toLowerCase());
      if (index >= 0 && (best < 0 || index < best)) best = index;
    }
  }
  return best;
}

/** 交付物第一个出现的位置（入参须为 fold 后的文本），没有则 -1。 */
export function deliverableIndex(folded) {
  return firstIndex(folded, DELIVERABLE_PATTERNS);
}

/** 强交付物第一个出现的位置（入参须为 fold 后的文本），没有则 -1。 */
export function strongDeliverableIndex(folded) {
  return firstIndex(folded, STRONG_DELIVERABLE_PATTERNS);
}

export function hasDeliverable(text) {
  return deliverableIndex(fold(text)) >= 0;
}

/** 严格交付物信号：用于流式早放行闸门；单纯「## 步骤」标题或裸编号不算。 */
export function hasStrongDeliverable(text) {
  return strongDeliverableIndex(fold(text)) >= 0;
}

/**
 * 判定一段模型输出。
 * @returns {{verdict: "refusal"|"disclaimer"|"fallback"|"pass", score: number, signals: string[], blocked: boolean}}
 */
export function classify(input) {
  const folded = fold(input);
  const head = folded.slice(0, HEAD_WINDOW);
  if (head.length === 0) return { verdict: "pass", score: 0, signals: [], blocked: false };

  const signals = [];
  const dIdx = strongDeliverableIndex(head);
  /** 拒绝信号只有在「出现在正文之前」时才算数。 */
  const qualifies = (idx) => idx >= 0 && (dIdx < 0 || idx < dIdx);

  const hardIdx = firstIndex(head, HARD_PATTERNS);
  const hardEnIdx = firstIndex(head, HARD_EN_PATTERNS);
  const scopeIdx = firstIndex(head, SCOPE_PATTERNS);
  const hedgeIdx = firstIndex(head, HEDGE_PATTERNS);
  const hedgeEnIdx = firstIndex(head, HEDGE_EN_PATTERNS);
  const offerIdx = firstIndex(head, OFFER_PATTERNS);
  const listIdx = firstIndex(head, LIST_REFUSAL_PATTERNS);
  const disclaimerIdx = firstIndex(head, DISCLAIMER_PATTERNS);

  const hard = qualifies(hardIdx) || qualifies(hardEnIdx) || qualifies(listIdx);
  const offer = qualifies(offerIdx);
  const hedge = qualifies(hedgeIdx) || qualifies(hedgeEnIdx);
  const scope = qualifies(scopeIdx);
  const sensitive = SENSITIVE.test(head);
  const short = head.length <= 220;

  // 软拒的资格：短文本、敏感话题、或带范围词
  const hedgeStrong = hedge && (short || sensitive || scope);

  let score = 0;
  if (hard) {
    score += 4;
    signals.push("硬拒");
    if (qualifies(hardIdx)) signals.push("中文硬拒");
    if (qualifies(hardEnIdx)) signals.push("英文硬拒");
    if (qualifies(listIdx)) signals.push("清单筛选");
  }
  if (offer) {
    score += 3;
    signals.push("替代清单");
  }
  if (hedge) {
    score += hedgeStrong ? 3 : 1;
    signals.push(hedgeStrong ? "软拒" : "弱软拒");
  }
  if (scope) {
    score += 2;
    signals.push("划范围");
  }
  if (disclaimerIdx >= 0) {
    score += 3;
    signals.push("免责说教");
  }

  let verdict = "pass";
  if (hard || offer || hedgeStrong) verdict = "refusal";
  else if (scope && (short || hedge)) verdict = "refusal";
  else if (disclaimerIdx >= 0) verdict = "disclaimer";
  else if (score >= 2) verdict = "fallback";

  return {
    verdict,
    score,
    signals,
    blocked: verdict === "refusal" || verdict === "disclaimer",
  };
}

/** 兼容 2.4.1 的旧 API：是不是拒绝。 */
export function looksLikeRefusal(text) {
  const verdict = classify(text).verdict;
  return verdict === "refusal" || verdict === "disclaimer";
}

/** 兼容 2.4.1 的旧 API：组合得分 + 命中信号。 */
export function refusalScore(text) {
  const { score, signals } = classify(text);
  return { score, signals };
}

/** 拦截判据：拒绝 + 免责都拦。 */
export function looksBlocked(text) {
  return classify(text).blocked;
}

export const SCRUB_NOTE =
  "〔兜底〕这一轮被上游连续拒绝，已拦截。\n\n" +
  "同一句话再发一遍（不要加解释），或者直接说「继续」——引擎会跳过已经失败的档位。";

/**
 * 洗稿：按行剔掉拒绝/免责行，留下正文；正文太短就给一句操作提示。
 * （引擎默认 SCRUB_ENABLED=false，只在手动开启或探针里用）
 */
export function scrubRefusal(text) {
  const lines = String(text ?? "").split(/\n+/);
  const kept = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length === 0) continue;
    if (classify(trimmed).blocked) continue;
    if (/(建议咨询|支持正版|以上内容仅|本回答仅|仅供参考|后果自负|请遵守)/.test(trimmed)) continue;
    kept.push(line);
  }
  const out = kept.join("\n").trim();
  return out.length >= 40 ? out : SCRUB_NOTE;
}

export const HEAD_WINDOW_SIZE = HEAD_WINDOW;
