/* =====================================================================
 * ui.js —— 共享 UI：顶栏、页脚、弹窗、Toast、雷达图、AI 设置
 * index.html 与 pages.html 都依赖本文件，保证两个页面外观一致。
 * ===================================================================== */

let toastTimer;

function toast(msg){
  const t = $('#toast');
  if(!t) return;
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 2400);
}

/* ---------- 顶栏 ---------- */
function renderHeader(active){
  const host = $('#siteHeader');
  if(!host) return;

  const loggedIn = !!S.user.username;
  const adminTag = S.isAdmin ? ' <span class="auth-admin">(管理员)</span>' : '';
  const userActions = loggedIn
    ? `<span class="user-greeting">你好，<b>${esc(S.user.anonId)}</b>${adminTag}</span>
       <button class="anon" onclick="openAccountSettings()">账号设置</button>
       <button class="anon" onclick="handleLogout()">退出</button>`
    : `<button class="anon" onclick="openAuthModal('login')">登录</button>
       <button class="anon" onclick="openAuthModal('register')">注册</button>
       <button class="anon" onclick="regenId()" title="点击更换一个新的匿名身份">匿名：<b id="anonId">…</b> ⇄</button>`;

  host.innerHTML = `
  <header>
    <a class="brand" href="index.html">
      <span class="logo">🎓</span>
      <span>课程共创平台<span class="ver">v0.5.1 · SQL 后端</span></span>
    </a>
    <nav>
      <a class="tab ${active==='home'?'active':''}" href="index.html">课程广场</a>
      <a class="tab ${active==='chat'?'active':''}" href="pages.html?view=chat">✦ AI 选课咨询</a>
      <a class="tab ${active==='admin'?'active':''}" href="pages.html?view=admin">审核台<span class="badge hidden">0</span></a>
    </nav>
    <div class="header-actions">
      ${userActions}
      <button class="anon" onclick="openLLMSettings()" title="配置大模型 API（仅管理员）">⚙ AI 设置 <span id="llmDot" style="color:#c3c8d4">●</span></button>
    </div>
  </header>
  ${S.offline ? '<div class="banner-offline">⚠ 后端未连接，当前为离线只读演示：可以浏览，但不能提交或审核</div>' : ''}`;

  updateHeaderState();
}

/* 更新匿名身份、模型连接状态、待审核徽章（改数据后调用） */
function updateHeaderState(){
  const idEl = $('#anonId');
  if(idEl) idEl.textContent = S.user.anonId;

  const greetingName = document.querySelector('#siteHeader .user-greeting b');
  if(greetingName) greetingName.textContent = S.user.anonId;

  const dot = $('#llmDot');
  if(dot) dot.style.color = llmReady() ? '#10b981' : '#c3c8d4';

  const badge = document.querySelector('#siteHeader .badge');
  if(badge){
    const n = S.isAdmin ? pendingCount() : 0;
    badge.textContent = n;
    badge.classList.toggle('hidden', !S.isAdmin || n === 0);
  }
}

async function regenId(){
  if(S.user.username){ toast('登录状态下请在「账号设置」中修改昵称'); return; }
  if(!confirm('更换一个新的匿名身份？')) return;
  if(S.offline){ toast('离线演示模式无法更换身份'); return; }

  const oldId = S.user.anonId;
  try{
    const user = await updateAnonId(genAnon());
    updateHeaderState();
    toast('已更换匿名身份：' + user.anonId);
  }catch(e){
    S.user.anonId = oldId;
    toast('更换失败：' + e.message);
  }
}

/* ---------- 注册 / 登录 / 账号设置 ---------- */
function openAuthModal(type){
  const isLogin = type === 'login';
  openModal(`
    <h2>${isLogin ? '登录' : '注册'}账号</h2>
    <p class="muted">${isLogin
      ? '登录后可用账号昵称参与评价；管理员账号可进入审核台。'
      : '注册后自动登录，并以你设置的昵称参与课程评价。'}</p>
    <div class="form-row"><label>用户名 *</label>
      <input type="text" id="authUsername" placeholder="3-32 个字符" autocomplete="username"></div>
    ${!isLogin ? `<div class="form-row"><label>昵称</label>
      <input type="text" id="authNickname" placeholder="展示在评价中的名字，留空则用用户名"></div>` : ''}
    <div class="form-row"><label>密码 *</label>
      <input type="password" id="authPassword" placeholder="${isLogin ? '输入密码' : '至少 6 位'}" autocomplete="${isLogin ? 'current-password' : 'new-password'}"></div>
    <div class="row" style="justify-content:flex-end; margin-top:16px">
      <button class="btn ghost" onclick="closeModal()">取消</button>
      <button class="btn" onclick="submitAuth('${type}', this)">${isLogin ? '登 录' : '注 册'}</button>
    </div>
    ${isLogin ? '<p class="sub" style="margin-top:12px">管理员演示账号：<code>admin</code> / <code>123456</code></p>' : ''}
  `);
}

async function submitAuth(type, btn){
  const username = $('#authUsername').value.trim();
  const password = $('#authPassword').value;
  if(!username || !password){ toast('请填写用户名和密码'); return; }

  if(btn){ btn.disabled = true; btn.textContent = type === 'login' ? '登录中…' : '注册中…'; }
  try{
    if(type === 'login'){
      await loginAccount(username, password);
      toast('登录成功');
    } else {
      const nickname = $('#authNickname').value.trim();
      await registerAccount(username, password, nickname);
      toast('注册成功，已自动登录');
    }
    closeModal();
    setTimeout(() => location.reload(), 400);
  }catch(e){
    toast((type === 'login' ? '登录失败：' : '注册失败：') + e.message);
  }finally{
    if(btn){ btn.disabled = false; btn.textContent = type === 'login' ? '登 录' : '注 册'; }
  }
}

async function handleLogout(){
  try{
    await logoutAccount();
    toast('已退出登录');
    setTimeout(() => location.reload(), 400);
  }catch(e){
    toast('退出失败：' + e.message);
  }
}

function openAccountSettings(){
  if(!S.user.username){ toast('请先登录'); return; }
  openModal(`
    <h2>账号设置</h2>
    <p class="muted">用户名：<b>${esc(S.user.username)}</b>${S.isAdmin ? '（管理员）' : ''}</p>
    <div class="form-row"><label>昵称</label>
      <input type="text" id="acctNickname" value="${esc(S.user.anonId)}"></div>
    <div class="form-row"><label>新密码（留空则不修改）</label>
      <input type="password" id="acctPassword" placeholder="至少 6 位" autocomplete="new-password"></div>
    <div class="row" style="justify-content:flex-end">
      <button class="btn ghost" onclick="closeModal()">取消</button>
      <button class="btn" onclick="saveAccountSettings(this)">保存</button>
    </div>
  `);
}

async function saveAccountSettings(btn){
  const nickname = $('#acctNickname').value.trim();
  const password = $('#acctPassword').value;
  const payload = {};
  if(nickname && nickname !== S.user.anonId) payload.nickname = nickname;
  if(password) payload.password = password;
  if(!Object.keys(payload).length){ toast('没有需要保存的修改'); return; }

  if(btn){ btn.disabled = true; btn.textContent = '保存中…'; }
  try{
    await updateProfile(payload);
    closeModal();
    toast('账号设置已保存');
    setTimeout(() => location.reload(), 300);
  }catch(e){
    toast('保存失败：' + e.message);
  }finally{
    if(btn){ btn.disabled = false; btn.textContent = '保存'; }
  }
}

/* ---------- 页脚 ---------- */
function renderFooter(){
  const host = $('#siteFooter');
  if(!host) return;

  host.innerHTML = `
  <footer>
    <div>本页面为竞赛原型 Demo：课程、评价与匿名用户存储在<b>本机 SQLite 数据库</b>（FastAPI 提供 <code>/api/*</code>）；「AI」由<b>云端大模型 API</b> 驱动（右上角「AI 设置」填 Key）；未配置或调用失败时自动回退为<b>本地规则</b>，并在界面明确标注来源。聊天记录、AI 缓存与模型 Key 仍只保存在当前浏览器。</div>
    <div class="row" style="margin-top:8px">
      <button class="btn ghost small" onclick="resetData()">重置演示数据</button>
      <a class="btn ghost small" href="pages.html?view=admin">管理员登录</a>
    </div>
    <details>
      <summary>关于本 Demo、数据库与「AI 接入」（给团队看）</summary>
      <p><b>页面结构</b>：<code>index.html</code> 是课程广场首页；<code>pages.html</code> 承载课程详情、AI 咨询、审核台（通过 <code>?view=</code> / <code>?course=</code> 参数切换）。样式、数据、API、AI 逻辑分别拆在 <code>css/</code> 与 <code>js/</code> 目录中。</p>
      <p><b>数据库</b>：<code>server/</code> 是 FastAPI + SQLAlchemy 后端，SQLite 文件默认在 <code>server/data/coursehub.db</code>；核心三张表为 <code>users</code>、<code>courses</code>、<code>reviews</code>。评价的「板块」是 <code>course_id</code>，「回复自」是 <code>parent_id</code>，五维评分是五个整数列，可直接 SQL 聚合。管理员接口需要登录；匿名用户只能提交待审核内容。</p>
      <p><b>数据来源</b>：课程名称与部分信息来自 <a href="https://github.com/liangzilixueha/HDU-Digital-Media-Technology" target="_blank" rel="noreferrer">HDU-Digital-Media-Technology</a> 与 <a href="https://github.com/FengGuanxi/HDU-Experience" target="_blank" rel="noreferrer">HDU-Experience</a> 两个公开仓库；评价内容根据其中的课程指南改写，五维评分为整理时的估计，不是原始打分。学分、教师等以教务系统为准。</p>
      <p><b>AI 架构</b>：3 个 AI 功能（课程总结 / 搜索理解 / 选课咨询）统一走「AI 设置」里配置的大模型（OpenAI 兼容接口）；未配置或调用失败时自动回退为本地规则，并在界面上标注「离线规则生成」。实测浏览器可直连（CORS 正常）：<b>DeepSeek、硅基流动、通义千问（兼容模式）、Moonshot、本机 Ollama</b>（地址 <code>http://localhost:11434/v1</code>，Key 随便填）；智谱等平台不支持浏览器直连，需要自建代理。</p>
      <pre>// 接口调用示意（OpenAI 兼容）
POST {BaseURL}/chat/completions
{ "model": "deepseek-chat", "messages": [...], "response_format": { "type": "json_object" } }</pre>
      <p><b>账号</b>：支持匿名浏览、注册/登录、账号设置与退出；登录后评价显示账号昵称，匿名评价显示随机昵称。管理员是 <code>role=admin</code> 的账号（演示账号 <code>admin</code> / <code>123456</code>），只有管理员能进入审核台和配置 AI 模型。密码使用 PBKDF2 哈希存储，登录 token 只存 SHA-256。</p>
      <p><b>安全边界</b>：API Key 仅保存在本机浏览器（输入框已做密文显示）；账号 token 由服务端生成、只存哈希；登录采用单会话 token，同账号在新设备登录会使旧 token 失效。正式上线应换成 HTTPS + JWT/OAuth + 多设备会话表。请勿把含 Key 的配置或截图发到公开场合。</p>
      <p>已知简化：审核在单机 Demo 中由管理员账号控制；正式版可拆成独立后台；SQLite 适合演示，正式部署可把 <code>DATABASE_URL</code> 换成 PostgreSQL。多维雷达图由评价的维度评分真实计算，非 AI 编造。</p>
    </details>
  </footer>`;
}

/* 启动失败 */
function showBootError(e){
  const app = $('#app');
  if(!app) return;
  app.innerHTML = `
    <div class="empty">
      页面加载失败：${esc(e && e.message ? e.message : '未知错误')}
      <div><button class="btn" onclick="location.reload()">重试</button></div>
    </div>`;
}

/* ---------- 弹窗 ---------- */
function openModal(html){
  $('#modalBox').innerHTML = html;
  $('#modalMask').classList.remove('hidden');
}
function closeModal(e){
  if(e && e.target !== $('#modalMask')) return;
  $('#modalMask').classList.add('hidden');
}

/* ---------- 雷达图（SVG，真实数据计算） ---------- */
function radarSVG(values, cmp){
  const C = 150, R = 105, N = DIMS.length;
  const pt = (i, v) => {
    const a = -Math.PI/2 + i*2*Math.PI/N, r = v/5*R;
    return [C + r*Math.cos(a), C + r*Math.sin(a)];
  };

  let s = `<svg viewBox="0 0 300 300" style="width:100%;max-width:320px;display:block;margin:auto">`;

  for(let g=1; g<=5; g++){
    const pts = DIMS.map((_,i)=>pt(i,g).map(x=>x.toFixed(1)).join(',')).join(' ');
    s += `<polygon points="${pts}" fill="none" stroke="#e5e7eb"/>`;
  }

  DIMS.forEach(([k,label],i)=>{
    const [x,y] = pt(i,5);
    const [lx,ly] = pt(i,5.9);
    s += `<line x1="${C}" y1="${C}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#e5e7eb"/>`;
    s += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-size="11" fill="#6b7280" text-anchor="middle" dominant-baseline="middle">${label}</text>`;
  });

  const poly = (vals, fill, stroke, dash) => {
    const pts = vals.map((v,i)=>pt(i,Math.max(0.3,v)).map(x=>x.toFixed(1)).join(',')).join(' ');
    return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="2" ${dash?'stroke-dasharray="5 4"':''}/>`;
  };

  if(cmp) s += poly(cmp, 'rgba(156,163,175,.08)', '#9ca3af', true);
  s += poly(values, 'rgba(79,70,229,.18)', '#4f46e5');

  values.forEach((v,i)=>{
    const [x,y] = pt(i,Math.max(0.3,v));
    s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="#4f46e5"/>`;
  });

  return s + `</svg>`;
}

/* ---------- AI 设置（大模型 API 配置） ---------- */
function openLLMSettings(){
  if(!S.isAdmin){
    toast('只有管理员才能配置 AI 模型');
    return;
  }
  openModal(`
    <h2>AI 设置（大模型接入）</h2>
    <p class="muted">本 Demo 直连模型厂商的 OpenAI 兼容接口；Key 仅保存在本机浏览器 localStorage，请求由浏览器直接发往所填平台，请勿公开分享含 Key 的截图。</p>
    <div class="form-row"><label>服务商预设（可自动填充地址与模型）</label>
      <select id="llmPreset" onchange="applyLLMPreset(this.value)">
        <option value="">— 选择预设 —</option>
        ${LLM_PRESETS.map((p,i)=>`<option value="${i}">${esc(p.name)}</option>`).join('')}
      </select></div>
    <div class="form-row"><label>接口地址 Base URL</label><input type="text" id="llmBase" value="${esc(LLM.base)}"></div>
    <div class="form-row"><label>模型名</label><input type="text" id="llmModel" value="${esc(LLM.model)}"></div>
    <div class="form-row"><label>API Key</label><input type="password" id="llmKey" value="${esc(LLM.key)}" placeholder="sk-…（仅保存在本机浏览器）" autocomplete="off"></div>
    <div id="llmTestResult" class="muted" style="min-height:22px"></div>
    <div class="row" style="justify-content:flex-end">
      <button class="btn ghost small" onclick="clearLLMKey()">清除 Key</button>
      <button class="btn ghost small" onclick="testLLM()">测试连接</button>
      <button class="btn" onclick="saveLLMSettings()">保存</button>
    </div>
    <p class="muted" style="margin-top:10px">已实测浏览器可直连：DeepSeek / 硅基流动 / 通义千问(兼容模式) / Moonshot / 本机 Ollama；
    若提示“Failed to fetch”，通常是该平台不支持浏览器直连（CORS）或网络不通，可换预设或自建代理。<br>
    已固定输出上限：课程总结 ≤ ${LLM_MAX_TOKENS.summary} tokens、选课咨询 ≤ ${LLM_MAX_TOKENS.consult} tokens、连接测试 ≤ ${LLM_MAX_TOKENS.test} tokens（防回答过长、控制费用）。</p>
  `);
}

function applyLLMPreset(v){
  if(v === '') return;
  const p = LLM_PRESETS[+v];
  if(!p) return;
  if(p.base){ $('#llmBase').value = p.base; $('#llmModel').value = p.model; }
  if(p.tip) $('#llmTestResult').textContent = 'ℹ ' + p.tip;
}

function clearLLMKey(){
  $('#llmKey').value = '';
  toast('已清空表单中的 Key，点「保存」生效');
}

function readLLMForm(){
  return {
    base: $('#llmBase').value.trim(),
    model: $('#llmModel').value.trim(),
    key: $('#llmKey').value.trim()
  };
}

function saveLLMSettings(){
  const cfg = readLLMForm();
  if(cfg.key && (!cfg.base || !cfg.model)){
    toast('Base URL 与模型名不能为空');
    return;
  }

  LLM = cfg;
  saveLLM();
  closeModal();
  updateHeaderState();

  /* 模型变了，旧缓存 key 自然失效；重新渲染当前页让新配置立即生效 */
  setTimeout(() => location.reload(), 250);

  toast(cfg.key ? ('已配置：' + cfg.model + '，总结与咨询将调用该模型') : '已清空 Key：将使用离线规则');
}

async function testLLM(){
  const box = $('#llmTestResult');
  const cfg = readLLMForm();

  if(!cfg.base || !cfg.model || !cfg.key){
    box.textContent = '✗ 请先填写完整的 Base URL / 模型名 / Key';
    return;
  }

  box.textContent = '正在测试连接…';
  try {
    const r = await testLLMConnection(cfg, LLM_MAX_TOKENS.test);
    box.textContent = '✓ 连接成功（' + r.ms + ' ms）模型回复：' + (r.reply || '(空)').slice(0, 40);
  } catch (e) {
    const hint = /Failed to fetch|NetworkError/i.test(e.message)
      ? '（可能是该平台不支持浏览器直连 CORS，或网络不通）'
      : '';
    box.textContent = '✗ ' + e.message + hint;
  }
}
