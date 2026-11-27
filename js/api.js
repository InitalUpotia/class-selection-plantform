/* =====================================================================
 * api.js —— 大模型 API 调用层（单独拆出，方便调整）
 *
 * 只负责三件事：
 *   1. 保存/读取浏览器里的模型配置（Base URL、模型名、Key）
 *   2. 发 OpenAI 兼容的 /chat/completions 请求（含超时、参数降级重试）
 *   3. 测试连接
 *
 * 业务提示词（总结/咨询）在 ai.js；token 上限在 config.js。
 * ===================================================================== */

const LLM_KEY = 'coursehub_llm_cfg_v1';

/* 默认配置：未填写 Key 时自动走离线规则 */
let LLM = (() => {
  try {
    const raw = localStorage.getItem(LLM_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return { base: 'https://api.deepseek.com', model: 'deepseek-chat', key: '' };
})();

function saveLLM(){
  try { localStorage.setItem(LLM_KEY, JSON.stringify(LLM)); } catch (e) {}
}
const llmReady = () => !!(LLM.key && LLM.base && LLM.model);

/* 兼容不支持 AbortSignal.timeout 的浏览器 */
function withTimeout(ms){
  if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) return AbortSignal.timeout(ms);
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms);
  return ctrl.signal;
}

/**
 * 调用大模型（OpenAI 兼容接口）
 * @param {Array} messages 聊天消息数组
 * @param {Object} opts
 *   - json: 是否要求模型返回 JSON（response_format）
 *   - timeoutMs: 超时时间
 *   - maxTokens: 输出 token 上限（0 表示不传）
 * @returns {Promise<string>} 模型回复文本（已去掉 R1 的  thinking 段）
 */
async function callLLM(messages, opts = {}) {
  const { json = false, timeoutMs = 60000, maxTokens = 0 } = opts;
  if (!llmReady()) throw new Error('未配置 API（点右上角「AI 设置」填入 Key）');

  const url = LLM.base.replace(/\/+$/, '') + '/chat/completions';

  const doFetch = async (useJson, useMaxTokens) => {
    const body = { model: LLM.model, messages, stream: false };
    if (useJson) body.response_format = { type: 'json_object' };
    if (useMaxTokens) body.max_tokens = useMaxTokens;

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + LLM.key
      },
      body: JSON.stringify(body),
      signal: withTimeout(timeoutMs)
    });

    if (!res.ok) {
      throw new Error('API ' + res.status + '：' + String(await res.text().catch(() => '')).slice(0, 180));
    }

    const data = await res.json();
    const content = String(data?.choices?.[0]?.message?.content ?? '');
    return content.replace(/ thinking[\s\S]*?<\/think>/g, '').trim();
  };

  try {
    return await doFetch(json, maxTokens);
  } catch (e) {
    /* 仅当平台明确报“请求参数错误”（400/422）时才降级重试；
       401/403/404/429 等（鉴权、限流）不属于参数问题，直接抛出，避免重复请求 */
    if (!/API (400|422)/.test(e.message)) throw e;
    try {
      return await doFetch(false, maxTokens);
    } catch (e2) {
      if (maxTokens && /API (400|422)/.test(e2.message)) return await doFetch(false, 0);
      throw e2;
    }
  }
}

/* 从模型回复中解析 JSON：兼容纯 JSON、```json 代码块、前后夹带解释文字 */
function parseJSON(text) {
  try { return JSON.parse(text); } catch (e) {}
  const m = text.match(/```json\s*([\s\S]*?)```/);
  if (m) return JSON.parse(m[1]);
  const m2 = text.match(/\{[\s\S]*\}/);
  if (m2) return JSON.parse(m2[0]);
  throw new Error('无法解析模型返回的 JSON：' + text);
}

/**
 * 测试连接（使用表单里的临时配置，不写入 localStorage）
 * @returns {Promise<{ms:number, reply:string}>}
 */
async function testLLMConnection(cfg, maxTokens = 16) {
  const t0 = performance.now();
  const res = await fetch(cfg.base.replace(/\/+$/, '') + '/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + cfg.key
    },
    body: JSON.stringify({
      model: cfg.model,
      messages: [{ role: 'user', content: '只回复两个字：你好' }],
      stream: false,
      max_tokens: maxTokens
    }),
    signal: withTimeout(30000)
  });

  if (!res.ok) {
    const t = String(await res.text().catch(() => '')).slice(0, 180);
    throw new Error('HTTP ' + res.status + '：' + t);
  }

  const data = await res.json();
  const reply = String(data?.choices?.[0]?.message?.content ?? '')
    .replace(/ thinking[\s\S]*?<\/think>/g, '').trim();

  return { ms: Math.round(performance.now() - t0), reply };
}
