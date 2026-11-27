/* =====================================================================
 * http.js —— 后端 API 客户端与登录凭证管理
 *
 * 与 api.js 的分工：
 *   · http.js  → 本项目的 SQL 后端（/api/*）
 *   · api.js   → 大模型厂商的 OpenAI 兼容接口
 * ===================================================================== */

const API_BASE = ''; // 同源部署：FastAPI 同时托管前端与 API

const TOKEN_KEY = 'coursehub_token_v1';       // 当前会话 token（匿名或登录账号）

let authToken = localStorage.getItem(TOKEN_KEY) || '';

function setAuthToken(token){
  authToken = token || '';
  if(token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

/* 兼容不支持 AbortSignal.timeout 的浏览器；api.js 也会复用 */
function withTimeout(ms){
  if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) return AbortSignal.timeout(ms);
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms);
  return ctrl.signal;
}

/**
 * 调用本项目的 SQL 后端。
 * @param {string} path 例如 '/api/bootstrap'
 * @param {object} opts { method, body, timeoutMs, auth }
 */
async function apiFetch(path, opts = {}){
  const {
    method = 'GET',
    body,
    timeoutMs = 15000,
    auth = true
  } = opts;

  const headers = { 'Content-Type': 'application/json' };
  if(auth && authToken) headers['Authorization'] = 'Bearer ' + authToken;

  let response;
  try {
    response = await fetch(API_BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: withTimeout(timeoutMs)
    });
  } catch (e) {
    if(e && e.name === 'TimeoutError') throw new Error('请求超时，请检查后端是否启动');
    throw new Error('无法连接后端，请确认服务已启动');
  }

  const text = await response.text();
  let data = null;
  if(text){
    try { data = JSON.parse(text); } catch (e) { /* 非 JSON 响应 */ }
  }

  if(!response.ok){
    const detail = data && data.detail ? data.detail : (text || ('HTTP ' + response.status));
    const message = typeof detail === 'string' ? detail : JSON.stringify(detail);
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
}

/* ---------- 注册 / 登录 / 退出 ---------- */
async function authRegister(username, password, nickname){
  const result = await apiFetch('/api/auth/register', {
    method: 'POST',
    body: { username, password, nickname: nickname || null },
    auth: false
  });
  setAuthToken(result.token);
  return result;
}

async function authLogin(username, password){
  const result = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: { username, password },
    auth: false
  });
  setAuthToken(result.token);
  return result;
}

async function authLogout(){
  try{
    await apiFetch('/api/auth/logout', { method: 'POST' });
  }finally{
    setAuthToken('');
  }
}

async function authUpdateProfile(payload){
  return apiFetch('/api/auth/me', { method: 'PATCH', body: payload });
}
