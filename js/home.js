/* =====================================================================
 * home.js —— 首页（课程广场）
 * 只负责：欢迎区、搜索、课程卡片、新建课程弹窗。
 * 子页面逻辑在 pages.js，共享组件在 ui.js。
 * ===================================================================== */

let homeQ = new URLSearchParams(location.search).get('q') || '';
let homeSearchTimer;

/* ---------- 页面骨架 ---------- */
function homeShell(){
  return `
  <div class="hero">
    <h1>选课不踩坑，先看课程评价</h1>
    <p>一个由同学共建的课程信息共创平台：搜索课程、查看多维评分、阅读匿名评价，还能让 AI 根据真实数据帮你做选课决策。</p>
    <div class="hero-stats">
      <div class="hero-stat"><b>${approvedCourses().length}</b><span>门已审核课程</span></div>
      <div class="hero-stat"><b>${approvedReviews().length}</b><span>条公开评价</span></div>
      <div class="hero-stat"><b>AI</b><span>总结与选课咨询</span></div>
    </div>
  </div>

  <div class="searchbar">
    <div class="input-wrap">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
      <input id="searchInput" placeholder="搜课程 / 老师 / 类别 / 标签，支持口语化（如“高数”“给分好的选修课”）…"
        value="${esc(homeQ)}" oninput="onSearch(this.value,event)">
    </div>
    <a class="btn" id="askAiBtn" href="pages.html?view=chat">问 AI</a>
    <button class="btn ghost" onclick="openNewCourse()">＋ 新建课程</button>
  </div>

  <div class="ai-hint" id="aiHint"></div>
  <div class="grid" id="courseGrid"></div>`;
}

/* ---------- 搜索结果 ---------- */
function askAiHref(q){
  const k = q.trim();
  return 'pages.html?view=chat' + (k ? '&q=' + encodeURIComponent(k) : '');
}

function renderHomeResults(q){
  const res = searchCourses(q);
  const hits = res ? res.hits : null;

  const list = hits || approvedCourses().slice().sort((a,b)=>{
    const st = c => {
      const rs = approvedReviews(c.id);
      const d = Object.fromEntries(DIMS.map(([k]) => [k, avg(rs.map(r=>r.dims[k]))]));
      return recIndex({d, n:rs.length});
    };
    return st(b) - st(a);
  });

  const cards = list.map(c => {
    const rs = approvedReviews(c.id);
    const d = {};
    DIMS.forEach(([k]) => d[k] = avg(rs.map(r=>r.dims[k])));

    const sum = localGenerateAISummary(c, rs);
    const idxNum = rs.length ? recIndex({d, n:rs.length}) : 0;
    const idx = f1(idxNum);
    const starCount = Math.min(5, Math.max(0, Math.round(idxNum)));
    const stars = '★'.repeat(starCount) + '☆'.repeat(5 - starCount);

    const catBar = CAT_BAR[c.category] || '';
    const catIcon = CAT_ICON[c.category] || '📚';

    return `<a class="card course-card" href="pages.html?course=${encodeURIComponent(c.id)}">
      <div class="category-bar ${catBar}"></div>
      <div style="padding-top:6px">
        <div class="name">${catIcon} ${esc(c.name)}</div>
        <div class="meta">${esc(c.teacher)} · ${esc(c.category)} · ${c.credit} 学分</div>
        <div class="desc">${esc(sum.empty ? c.intro : sum.overview)}</div>
        <div>${(c.tags||[]).slice(0,3).map(t=>`<span class="chip gray">${esc(t)}</span>`).join('')}</div>
        <div class="footer">
          <span class="score-pill"><span class="stars">${stars}</span> ${idx} 推荐指数</span>
          <span class="sub">${rs.length} 条评价 →</span>
        </div>
      </div>
    </a>`;
  }).join('');

  const hint = res
    ? (res.hits.length
        ? (res.mode === 'expanded'
            ? (res.norm !== q.trim()
                ? `AI 搜索理解：已将「${esc(q.trim())}」按同义词扩展为「${esc(res.norm)}」，找到 ${res.hits.length} 门`
                : `AI 搜索理解：已按需求词（如“给分”“通识”等）扩展匹配，找到 ${res.hits.length} 门`)
            : `找到 ${res.hits.length} 门与「${esc(q.trim())}」相关的课程`)
        : `没有找到与「${esc(q.trim())}」相关的课程（可点「问 AI」咨询助手）`)
    : `共 ${approvedCourses().length} 门课程 · ${approvedReviews().length} 条已审核评价 · 按同学推荐指数排序`;

  $('#aiHint').innerHTML = hint;
  $('#courseGrid').innerHTML = cards || `
    <div class="empty" style="grid-column:1/-1">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
      <div>没有找到相关课程</div>
      <a class="btn ghost" href="${askAiHref(q)}">去问 AI 咨询助手</a>
    </div>`;

  const askBtn = $('#askAiBtn');
  if(askBtn) askBtn.href = askAiHref(q);
}

/* ---------- 搜索输入 ---------- */
function onSearch(v, e){
  /* 中文输入法组词过程中不重渲染，避免打断输入 */
  if(e && (e.isComposing || e.keyCode === 229)) return;

  homeQ = v;
  clearTimeout(homeSearchTimer);
  homeSearchTimer = setTimeout(() => {
    renderHomeResults(homeQ);

    const url = homeQ.trim()
      ? 'index.html?q=' + encodeURIComponent(homeQ.trim())
      : 'index.html';
    history.replaceState(null, '', url);
  }, 220);
}

/* ---------- 新建课程 ---------- */
function openNewCourse(){
  openModal(`
    <h2>新建课程 <span class="muted" style="font-weight:400">（提交后进入人工审核）</span></h2>
    <div class="form-row"><label>课程名称 *</label><input type="text" id="ncName" placeholder="如：民法与生活"></div>
    <div class="form-row"><label>授课教师 *</label><input type="text" id="ncTeacher" placeholder="如：张帆"></div>
    <div class="form-row"><label>课程类别</label>
      <select id="ncCat">${CATEGORIES.map(c=>`<option>${c}</option>`).join('')}</select></div>
    <div class="form-row"><label>学分</label><input type="text" id="ncCredit" value="2"></div>
    <div class="form-row"><label>课程简介（几十字即可）</label><textarea id="ncIntro" placeholder="这门课讲什么、怎么考核、适合谁…"></textarea></div>
    <div class="row" style="justify-content:flex-end">
      <button class="btn ghost" onclick="closeModal()">取消</button>
      <button class="btn" onclick="submitNewCourse(this)">提交审核</button>
    </div>
  `);
}

async function submitNewCourse(btn){
  const name = $('#ncName').value.trim();
  const teacher = $('#ncTeacher').value.trim();
  const intro = $('#ncIntro').value.trim();
  const cat = $('#ncCat').value;
  const credit = parseFloat($('#ncCredit').value) || 2;

  if(!name || !teacher){ toast('请填写课程名称和授课教师'); return; }
  if(S.courses.some(c => c.status!=='rejected' && c.name===name && c.teacher===teacher)){
    toast('课程库中已有同名课程');
    return;
  }

  if(btn){ btn.disabled = true; btn.textContent = '提交中…'; }
  try{
    await createCourse({
      name, teacher, category:cat, credit, intro, tags:[]
    });
    closeModal();
    updateHeaderState();
    toast('已提交，等待人工审核（可在“审核台”体验该流程）');
  }catch(e){
    toast('提交失败：' + e.message);
  }finally{
    if(btn){ btn.disabled = false; btn.textContent = '提交审核'; }
  }
}

/* ---------- 启动 ---------- */
$('#app').innerHTML = '<div class="boot-loading">正在连接数据库…</div>';

dataReady.then(() => {
  renderHeader('home');
  renderFooter();
  $('#app').innerHTML = homeShell();
  renderHomeResults(homeQ);
}).catch(showBootError);
