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

  const user = getCurrentUser();
  const isAdmin = user && user.role === 'admin'; // 判断是否为管理员
  // 未登录显示登录/注册，已登录显示欢迎及退出按钮
  const userActions = user 
    ? `<span style="font-size:13px;color:#6b7280;margin-right:12px">你好，<b>${esc(user.nickname)}</b>${user.role==='admin'?' <span style="color:#4f46e5;font-weight:bold">(管理员)</span>':''}</span>
       <button class="anon" onclick="handleLogout()" title="退出登录">退出</button>`
    : `<button class="anon" onclick="openAuthModal('login')">登录</button>
       <button class="anon" onclick="openAuthModal('register')">注册</button>
       <button class="anon" onclick="regenId()" title="点击更换一个新的匿名身份">匿名：<b id="anonId">…</b> ⇄</button>`;

  host.innerHTML = `
  <header>
    <a class="brand" href="index.html">
      <span class="logo">🎓</span>
      <span>课程共创平台<span class="ver">v0.4 · API + 离线回退</span></span>
    </a>
    <nav>
      <a class="tab ${active==='home'?'active':''}" href="index.html">课程广场</a>
      <a class="tab ${active==='chat'?'active':''}" href="pages.html?view=chat">✦ AI 选课咨询</a>
      <a class="tab ${active==='admin'?'active':''}" href="pages.html?view=admin">审核台<span class="badge hidden">0</span></a>
    </nav>
    <div class="header-actions">
      ${userActions}
      <button class="anon" onclick="openLLMSettings()" title="配置大模型 API">⚙ AI 设置 <span id="llmDot" style="color:#c3c8d4">●</span></button>
    </div>
  </header>`;

  updateHeaderState();
}

/* 更新状态 */
function updateHeaderState(){
  const idEl = $('#anonId');
  if(idEl) idEl.textContent = S.user.anonId;

  const dot = $('#llmDot');
  if(dot) dot.style.color = llmReady() ? '#10b981' : '#c3c8d4';

  const badge = document.querySelector('#siteHeader .badge');
  if(badge){
    const n = pendingCount();
    badge.textContent = n;
    badge.classList.toggle('hidden', n === 0);
  }
}

function regenId(){
  if(!confirm('更换一个新的匿名身份？')) return;
  S.user.anonId = genAnon();
  save();
  updateHeaderState();
  toast('已更换匿名身份：' + S.user.anonId);
}

/* ---------- 页脚 ---------- */
function renderFooter(){
  const host = $('#siteFooter');
  if(!host) return;

  host.innerHTML = `
  <footer>
    <div>本页面为竞赛原型 Demo：「AI」由<b>云端大模型 API</b> 驱动（右上角「AI 设置」填 Key，支持 DeepSeek / 通义 / Moonshot / 本机 Ollama 等）；未配置或调用失败时自动回退为<b>本地规则</b>，并在界面明确标注来源；数据仅保存在当前浏览器（localStorage），不上传任何服务器。</div>
    <div class="row" style="margin-top:8px">
      <button class="btn ghost small" onclick="resetData()">重置演示数据</button>
    </div>
    <details>
      <summary>关于本 Demo 与「AI 接入」（给团队看）</summary>
      <p><b>页面结构</b>：<code>index.html</code> 是课程广场首页；<code>pages.html</code> 承载课程详情、AI 咨询、审核台（通过 <code>?view=</code> / <code>?course=</code> 参数切换）。样式、数据、API、AI 逻辑分别拆在 <code>css/</code> 与 <code>js/</code> 目录中，方便分工修改。</p>
      <p><b>AI 架构</b>：3 个 AI 功能（课程总结 / 搜索理解 / 选课咨询）统一走「AI 设置」里配置的大模型（OpenAI 兼容接口）；未配置或调用失败时自动回退为本地规则，并在界面上标注「离线规则生成」。实测浏览器可直连（CORS 正常）：<b>DeepSeek、硅基流动、通义千问（兼容模式）、Moonshot、本机 Ollama</b>（地址 <code>http://localhost:11434/v1</code>，Key 随便填）；智谱等平台不支持浏览器直连，需要自建代理。</p>
      <pre>// 接口调用示意（OpenAI 兼容）
POST {BaseURL}/chat/completions
{ "model": "deepseek-chat", "messages": [...], "response_format": { "type": "json_object" } }</pre>
      <p><b>安全</b>：API Key 仅保存在本机浏览器（输入框已做密文显示），请求由浏览器直接发往所填平台；换一台电脑只需重新填一次 Key；请勿把含 Key 的配置或截图发到公开场合。</p>
      <p>已知简化：人工审核在单浏览器内模拟（审核台即“管理员视图”）；多维雷达图由评价的维度评分真实计算，非 AI 编造。</p>
    </details>
  </footer>`;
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
  // 【新增】安全校验：非管理员禁止打开
  const user = getCurrentUser();
  if (!user || user.role !== 'admin') {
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
/* ---------- 登录/注册逻辑 ---------- */
function openAuthModal(type) {
  const isLogin = type === 'login';
  openModal(`
    <h2>${isLogin ? '登录' : '注册'}账号</h2>
    <p class="muted">${isLogin ? '登录后可使用管理员账号体验审核功能。' : '注册后将以真实昵称参与课程评价。'}</p>
    <div class="form-row"><label>用户名 *</label><input type="text" id="authUsername" placeholder="输入用户名"></div>
    ${!isLogin ? `<div class="form-row"><label>昵称</label><input type="text" id="authNickname" placeholder="输入展示的昵称"></div>` : ''}
    <div class="form-row"><label>密码 *</label><input type="password" id="authPassword" placeholder="输入密码"></div>
    <div class="row" style="justify-content:flex-end; margin-top:16px">
      <button class="btn ghost" onclick="closeModal()">取消</button>
      <button class="btn" onclick="submitAuth('${type}')">${isLogin ? '登 录' : '注 册'}</button>
    </div>
    ${isLogin ? `<p style="font-size:12px; color:#9ca3af; margin-top:10px">提示：管理员测试账号为 <b>admin</b>，密码为 <b>123456</b></p>` : ''}
  `);
}

function submitAuth(type) {
  const username = $('#authUsername').value.trim();
  const password = $('#authPassword').value.trim();
  if(!username || !password) return toast('请填写用户名和密码');

  if (type === 'login') {
    const res = loginUser(username, password);
    if (res.success) {
      toast('登录成功');
      closeModal();
      setTimeout(() => location.reload(), 500); // 刷新页面应用状态
    } else {
      toast(res.msg);
    }
  } else {
    const nickname = $('#authNickname').value.trim();
    const res = registerUser(username, password, nickname);
    if (res.success) {
      toast('注册成功，请登录');
      openAuthModal('login'); // 切换到登录
    } else {
      toast(res.msg);
    }
  }
}

function handleLogout() {
  logoutUser();
  toast('已退出登录');
  setTimeout(() => location.reload(), 500);
}

