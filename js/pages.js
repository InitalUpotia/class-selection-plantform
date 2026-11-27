/* =====================================================================
 * pages.js —— 子页面（一个文件承载三种视图，通过 URL 参数路由）
 *
 *   pages.html?course=4      课程详情
 *   pages.html?view=chat      AI 选课咨询
 *   pages.html?view=admin     人工审核台
 *   pages.html?view=chat&q=…  AI 咨询并预填问题
 *
 * 页面之间是真实跳转；业务数据来自 SQL 后端，聊天记录/AI 缓存存在 localStorage。
 * ===================================================================== */

const PAGE_PARAMS = new URLSearchParams(location.search);
const PAGE_VIEW = PAGE_PARAMS.get('view') || '';
const PAGE_COURSE = PAGE_PARAMS.get('course') || '';
const PAGE_Q = PAGE_PARAMS.get('q') || '';

/* =====================================================================
 * 一、课程详情
 * ===================================================================== */

function initDetail(cid){
  const rawId = String(cid);
  const c = S.courses.find(x => String(x.id) === rawId);
  document.title = (c ? c.name : '课程详情') + ' · 课程共创平台';

  if(!c || c.status !== 'approved'){
    $('#app').innerHTML = `
      <div class="empty">
        课程不存在或未通过审核
        <div><a class="btn ghost" href="index.html">返回课程广场</a></div>
      </div>`;
    return;
  }

  $('#app').innerHTML = renderDetail(c);
  setupSummary(c);
}

function renderDetail(c){
  const cid = c.id;
  const rs = approvedReviews(cid);
  const sum = localGenerateAISummary(c, rs);

  const d = {};
  DIMS.forEach(([k]) => d[k] = avg(rs.map(r=>r.dims[k])));

  const all = approvedReviews();
  const cmp = {};
  DIMS.forEach(([k]) => cmp[k] = avg(all.map(r=>r.dims[k])));

  const kwChips = sum.keywords.map(([w,p]) =>
    `<span class="chip ${p>0?'green':(p<0?'red':'gray')}">${esc(w)}</span>`).join('');

  const reviewCard = (r, isReply = false) => {
    const replies = isReply ? [] : repliesFor(r.id);
    const avatarText = r.anonId.startsWith('指南整理') ? '📄' : r.anonId.slice(0, 1);
    return `<div class="${isReply ? 'review-reply' : 'review-item'}">
      <div class="who"><div class="avatar">${esc(avatarText)}</div>${esc(r.anonId)} · ${fmtDate(r.time)}${isReply ? ' · 回复' : ''}</div>
      ${!isReply && r.dims ? `<div class="dims">${DIMS.map(([k,label]) => `<span>${label} <b>${r.dims[k]}</b></span>`).join('')}</div>` : ''}
      <p>${esc(r.text)}</p>
      ${!isReply ? `<div class="review-actions">
        <div>${(r.tags||[]).map(t=>`<span class="chip gray">${esc(t)}</span>`).join('')}</div>
        <button class="btn ghost small" onclick="openReplyForm('${r.id}')">↩ 回复</button>
      </div>` : ''}
      ${replies.length ? `<div class="review-replies">${replies.map(x => reviewCard(x, true)).join('')}</div>` : ''}
    </div>`;
  };

  const reviewsHtml = rs.length ? rs.map(r => reviewCard(r)).join('')
    : `<div class="empty">还没有通过审核的评价，点上方「写评价」贡献第一条吧</div>`;

  return `
  <a class="back" href="index.html">← 返回课程广场</a>
  <div class="detail-grid">
    <div>
      <div class="card detail-header">
        <h1>${esc(c.name)} <span class="chip brand">${esc(c.category)}</span></h1>
        <div class="subtitle">
          <span>👤 ${esc(c.teacher)}</span>
          <span>📚 ${c.credit} 学分</span>
          <span>📝 ${rs.length} 条已审核评价</span>
        </div>
        <p class="intro">${esc(c.intro||'')}</p>
        <div class="tags-row">
          <div>${(c.tags||[]).map(t=>`<span class="chip gray">${esc(t)}</span>`).join('')}</div>
          <button class="btn small" onclick="openReviewForm('${c.id}')">✍ 写评价</button>
        </div>
      </div>

      <div class="card summary-card" style="margin-top:16px" id="ai-summary-card">
        <h2>AI 课程总结<span class="ai-tag" id="ai-summary-tag">生成中…</span></h2>
        <div id="ai-summary-hint" class="ai-hint" style="margin:4px 0 10px">✦ 正在准备总结…</div>
        <div id="ai-summary-content">
          <p>${esc(sum.overview)}</p>
          <div class="kwline">${kwChips || '<span class="sub">（样本中未提取到高频关键词）</span>'}</div>
          <div class="summary-block"><h3>👍 同学们认可的点</h3><ul>${sum.pros.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>
          <div class="summary-block"><h3>⚠️ 需要注意</h3><ul>${sum.cons.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>
          <div class="summary-block"><h3>🎯 适合谁</h3><p>${esc(sum.audience)}</p></div>
        </div>
      </div>

      <div class="card" style="margin-top:16px">
        <h2>课程评价（${rs.length}）</h2>${reviewsHtml}
      </div>
    </div>

    <div>
      <div class="card radar-card">
        <h2>课程特性多维图<span class="ai-tag">由评价数据实时计算</span></h2>
        ${radarSVG(DIMS.map(([k])=>d[k]), all.length ? DIMS.map(([k])=>cmp[k]) : null)}
        <div class="legend">
          <span><i style="background:#4f46e5"></i>本课程</span>
          <span><i style="background:#9ca3af"></i>全校平均</span>
        </div>
      </div>

      <div class="card" style="margin-top:16px">
        <h2>维度均分</h2>
        <div class="stats-list">
          ${DIMS.map(([k,label]) => {
            const v = d[k];
            return `<div class="stat-row">
              <span class="label">${label}</span>
              <div class="bar"><i style="width:${Math.max(4, v/5*100)}%"></i></div>
              <span class="value">${f1(v)}</span>
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>
  </div>`;
}

/* ---------- 回复评价 ---------- */
function openReplyForm(reviewId){
  const parent = S.reviews.find(r => String(r.id) === String(reviewId));
  if(!parent) return;

  openModal(`
    <h2>回复 ${esc(parent.anonId)} 的评价</h2>
    <p class="muted">回复将以${S.user.username ? '账号昵称' : '匿名身份'} <b>${esc(S.user.anonId)}</b> 提交，审核通过后展示。</p>
    <div class="form-row"><label>回复内容（至少 2 字）</label>
      <textarea id="replyText" placeholder="补充信息、提问或感谢…"></textarea></div>
    <div class="row" style="justify-content:flex-end">
      <button class="btn ghost" onclick="closeModal()">取消</button>
      <button class="btn" onclick="submitReply('${reviewId}', this)">提交回复</button>
    </div>
  `);
}

async function submitReply(reviewId, btn){
  const text = $('#replyText').value.trim();
  if(text.length < 2){ toast('回复至少 2 个字'); return; }

  if(btn){ btn.disabled = true; btn.textContent = '提交中…'; }
  try{
    await createReply(reviewId, text);
    closeModal();
    updateHeaderState();
    toast('回复已提交，等待人工审核');
  }catch(e){
    toast('回复失败：' + e.message);
  }finally{
    if(btn){ btn.disabled = false; btn.textContent = '提交回复'; }
  }
}

/* AI 总结：优先云端；未配置/失败时保留离线规则结果并如实提示 */
function renderSummaryInto(box, sum){
  if(!box) return;
  const kwChips = sum.keywords.map(([w,p]) =>
    `<span class="chip ${p>0?'green':(p<0?'red':'gray')}">${esc(w)}</span>`).join('');

  box.innerHTML = `
    <p>${esc(sum.overview)}</p>
    <div class="kwline">${kwChips || '<span class="sub">（样本中未提取到高频关键词）</span>'}</div>
    <div class="summary-block"><h3>👍 同学们认可的点</h3><ul>${sum.pros.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>
    <div class="summary-block"><h3>⚠️ 需要注意</h3><ul>${sum.cons.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>
    <div class="summary-block"><h3>🎯 适合谁</h3><p>${esc(sum.audience)}</p></div>
  `;
}

function setSummaryTag(sum){
  const tag = document.getElementById('ai-summary-tag');
  if(!tag) return;
  tag.textContent = !sum ? '暂无评价'
    : sum._source === 'llm' ? '云端模型生成'
    : sum._source === 'local' ? '离线规则生成'
    : '模型/规则生成';
}

function setupSummary(c){
  const cid = c.id;
  const rs = approvedReviews(cid);
  const key = summaryCacheKey(c, rs);

  const box = document.getElementById('ai-summary-content');
  const hint = document.getElementById('ai-summary-hint');

  if(!rs.length){
    setSummaryTag(null);
    if(hint) hint.classList.add('hidden');
    return;
  }

  if(S.aiCache[key]){
    renderSummaryInto(box, S.aiCache[key]);
    setSummaryTag(S.aiCache[key]);
    if(hint) hint.classList.add('hidden');
    return;
  }

  const latest = S.aiCache[latestSummaryKey(c)];
  if(latest){
    renderSummaryInto(box, latest);
    setSummaryTag(latest);
    if(hint){
      hint.textContent = llmReady()
        ? '✦ 评价有更新，正在生成新的总结，当前显示上一次的结果…'
        : '✦ 未配置 API，当前显示上一次的总结（点右上角「AI 设置」可接入大模型）';
    }
  } else if(llmReady()){
    if(hint) hint.textContent = '✦ 正在调用云端模型生成总结（首次约 3–15 秒）…';
  } else {
    setSummaryTag({ _source: 'local' });
    if(hint) hint.textContent = '✦ 未配置 API，以下为离线规则总结（点右上角「AI 设置」可接入大模型）';
  }

  if(!llmReady()) return;

  generateAISummary(c, rs).then(sum => {
    renderSummaryInto(box, sum);
    setSummaryTag(sum);
    if(!hint) return;
    if(sum._err){
      hint.textContent = '✦ 云端调用失败（' + String(sum._err).slice(0, 90) + '…），当前为离线规则总结';
    } else {
      hint.classList.add('hidden');
    }
  }).catch(e => {
    console.warn('AI 总结加载失败', e);
    setSummaryTag({ _source: 'local' });
    if(hint) hint.textContent = '✦ 总结生成失败（' + e.message + '），当前为离线规则总结';
  });
}

/* ---------- 写评价 ---------- */
function openReviewForm(cid){
  const c = S.courses.find(x => String(x.id) === String(cid));
  if(!c) return;

  openModal(`
    <h2>为《${esc(c.name)}》写评价</h2>
    <p class="muted">将以${S.user.username ? '账号昵称' : '匿名身份'} <b>${esc(S.user.anonId)}</b> 提交，审核通过后展示。</p>
    ${DIMS.map(([k,label])=>`
      <div class="slider-row">
        <div class="lab"><span>${label}</span><b id="v-${k}">3</b></div>
        <div class="lab" style="justify-content:space-between;font-size:11px"><span>${DIM_HINTS[k][0]}</span><span>${DIM_HINTS[k][1]}</span></div>
        <input type="range" id="r-${k}" min="1" max="5" value="3" oninput="$('#v-${k}').textContent=this.value">
      </div>`).join('')}
    <div class="form-row"><label>标签（可多选）</label>
      <div class="tagpick" id="rvTags">${REVIEW_TAGS.map(t=>`<button type="button" onclick="this.classList.toggle('on')">${t}</button>`).join('')}</div></div>
    <div class="form-row"><label>你的评价（至少 10 字，讲真话、讲细节）</label>
      <textarea id="rvText" placeholder="例如：结课要做什么、给分情况、每周投入多少时间、适合什么样的人…"></textarea></div>
    <div class="row" style="justify-content:flex-end">
      <button class="btn ghost" onclick="closeModal()">取消</button>
      <button class="btn" onclick="submitReview('${cid}', this)">提交（进入人工审核）</button>
    </div>
  `);
}

async function submitReview(cid, btn){
  const text = $('#rvText').value.trim();
  if(text.length < 10){ toast('评价至少写 10 个字哦'); return; }

  const dims = {};
  DIMS.forEach(([k]) => dims[k] = +$('#r-'+k).value);
  const tags = [...$('#rvTags').querySelectorAll('button.on')].map(b=>b.textContent);

  if(btn){ btn.disabled = true; btn.textContent = '提交中…'; }
  try{
    await createReview(cid, { text, dims, tags });
    closeModal();
    updateHeaderState();
    toast('评价已提交，等待人工审核');
  }catch(e){
    toast('评价提交失败：' + e.message);
  }finally{
    if(btn){ btn.disabled = false; btn.textContent = '提交（进入人工审核）'; }
  }
}

/* =====================================================================
 * 二、AI 选课咨询
 * ===================================================================== */

let chatPending = false;
let chipRegistry = [];

function initChat(prefill){
  document.title = 'AI 选课咨询 · 课程共创平台';

  $('#app').innerHTML = `
  <div class="card chat-wrap" style="padding:18px">
    <div class="chat-log" id="chatLog"></div>
    <div class="chat-input">
      <input id="chatInput" placeholder="例如：我是大一新生，想要几门给分好、作业少的通识课…"
        onkeydown="if(event.key==='Enter')sendChat()">
      <button class="btn" onclick="sendChat()">发送</button>
    </div>
  </div>`;

  renderChatLog();

  if(prefill){
    const inp = $('#chatInput');
    inp.value = prefill;
    inp.focus();
  }
}

function renderChatLog(){
  chipRegistry = [];

  const msgs = S.chats.map(m => {
    if(m.role === 'user') return `<div class="bubble user">${esc(m.text)}</div>`;

    const cards = (m.courseIds||[]).map(id=>{
      const c = S.courses.find(x => String(x.id) === String(id));
      if(!c || c.status !== 'approved') return '';
      const det = (m.detail||[]).find(x => x.id === id);
      const rs = approvedReviews(id);
      return `<a class="chat-course" href="pages.html?course=${encodeURIComponent(id)}">
        <div class="left">
          <b>${esc(c.name)}</b> · ${esc(c.teacher)}
          <div class="why">${det ? esc(det.why.join(' / ')) : `${rs.length} 条评价`}</div>
        </div>
        ${det ? `<span class="pct">${det.pct}%</span>` : `<span class="sub">查看 →</span>`}
      </a>`;
    }).join('');

    const chips = (m.chips||[]).map(q => {
      const i = chipRegistry.length;
      chipRegistry.push(q);
      return `<button onclick="askAI(${i})">${esc(q)}</button>`;
    }).join('');

    const note = m.note ? `<div class="ai-hint" style="margin:8px 0 0">${esc(m.note)}</div>` : '';

    const body = m.typing
      ? '<span class="typing"><span class="typing-dots"><span></span><span></span><span></span></span> 正在检索课程库并分析评价…</span>'
      : esc(m.text);

    return `<div class="bubble bot">${body}${note}${cards}
      ${chips ? `<div class="quick" style="margin-top:8px">${chips}</div>` : ''}</div>`;
  }).join('');

  const log = $('#chatLog');
  if(log){
    log.innerHTML = msgs;
    log.scrollTop = log.scrollHeight;
  }
}

function askAI(i){
  const q = chipRegistry[i];
  if(q) pushChat(q);
}

function sendChat(){
  const inp = $('#chatInput');
  const q = inp.value.trim();
  if(!q) return;
  inp.value = '';
  pushChat(q);
}

async function pushChat(q){
  if(chatPending){ toast('上一条还在处理中，请稍候…'); return; }
  chatPending = true;

  S.chats.push({ role:'user', text:q });
  S.chats.push({ role:'bot', text:'正在检索课程库并分析评价…', typing:true });
  renderChatLog();

  try {
    const r = await consultReply(q);
    S.chats = S.chats.filter(m => !m.typing);
    S.chats.push({
      role:'bot',
      text:r.text,
      courseIds:r.courseIds,
      detail:r.detail,
      chips:r.chips,
      note:r.note
    });
  } catch (e) {
    S.chats = S.chats.filter(m => !m.typing);
    S.chats.push({ role:'bot', text:'咨询失败：' + e.message });
  }

  chatPending = false;
  saveChats();
  renderChatLog();
}

/* =====================================================================
 * 三、人工审核台
 * ===================================================================== */

function initAdmin(){
  document.title = '审核台 · 课程共创平台';
  if(!S.isAdmin){
    const loggedIn = !!S.user.username;
    $('#app').innerHTML = `
      <div class="empty" style="padding:70px 20px">
        <h2 style="font-size:24px;margin-bottom:12px">🔒 仅管理员可访问</h2>
        <p class="muted" style="margin-bottom:8px">审核台需要管理员账号。普通账号与匿名用户只能提交待审核内容，不能直接通过或驳回。</p>
        <p class="sub" style="margin-bottom:20px">${loggedIn ? '当前登录账号没有管理员权限。' : '演示管理员账号：admin / 123456'}</p>
        <div class="row" style="justify-content:center">
          <button class="btn" onclick="openAuthModal('login')">登录管理员账号</button>
          <a class="btn ghost" href="index.html">返回首页</a>
        </div>
      </div>`;
    return;
  }
  $('#app').innerHTML = renderAdmin();
}

function renderAdmin(){
  const pc = S.courses.filter(c => c.status === 'pending');
  const pr = S.reviews.filter(r => r.status === 'pending');
  const doneC = S.courses.filter(c => c.status === 'approved').length;
  const rej = S.reviews.filter(r => r.status === 'rejected').length
            + S.courses.filter(c => c.status === 'rejected').length;

  const courseName = id => {
    const c = S.courses.find(x => x.id === id);
    return c ? c.name : '(课程已被删除)';
  };

  return `
  <div class="card">
    <div class="row" style="justify-content:space-between;align-items:flex-start">
      <div>
        <h1>人工审核台 <span class="muted" style="font-weight:400">（单机 Demo 中即“管理员视图”，正式版为独立后台）</span></h1>
        <p class="muted">所有新建课程与上传评价须先经人工审核，通过后才会在课程广场与 AI 总结中出现——这是内容可信与合规的第一道关。</p>
      </div>
      <button class="btn ghost small" onclick="handleLogout()">退出登录</button>
    </div>
    <div class="admin-stats">
      <div class="admin-stat"><b>${doneC}</b><span>已通过课程</span></div>
      <div class="admin-stat"><b>${pc.length + pr.length}</b><span>待处理</span></div>
      <div class="admin-stat"><b>${rej}</b><span>历史驳回</span></div>
    </div>
  </div>

  <div class="card" style="margin-top:16px">
    <h2>待审核课程（${pc.length}）</h2>
    ${pc.length ? pc.map(c => `
      <div class="pending-item">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">
          <div>
            <b>${esc(c.name)}</b> <span class="sub">${esc(c.teacher)} · ${esc(c.category)} · ${c.credit} 学分</span>
            <p class="muted" style="margin:6px 0">${esc(c.intro||'')}</p>
            <div>标签：${(c.tags||[]).map(t=>`<span class="chip gray">${esc(t)}</span>`).join('')}</div>
          </div>
          <span class="status-tag pending">待审核</span>
        </div>
        <div class="ops">
          <button class="btn small ok" onclick="moderate('course','${c.id}',true,this)">✓ 通过</button>
          <button class="btn small bad" onclick="moderate('course','${c.id}',false,this)">✗ 驳回</button>
        </div>
      </div>`).join('') : '<div class="empty">暂无待审核课程</div>'}
  </div>

  <div class="card" style="margin-top:16px">
    <h2>待审核评价（${pr.length}）</h2>
    ${pr.length ? pr.map(r => `
      <div class="pending-item">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">
          <div>
            <b>${esc(courseName(r.courseId))}</b> <span class="sub">${esc(r.anonId)} · ${fmtDate(r.time)}</span>
            ${r.parentId ? '<span class="chip teal">回复</span>' : ''}
            ${r.dims ? `<div class="dims" style="margin:8px 0">${DIMS.map(([k,label])=>`<span>${label} <b>${r.dims[k]}</b></span>`).join(' · ')}</div>` : '<div class="sub" style="margin:8px 0">（这是一条回复，无维度评分）</div>'}
            <p>${esc(r.text)}</p>
            <div>标签：${(r.tags||[]).map(t=>`<span class="chip gray">${esc(t)}</span>`).join('')}</div>
          </div>
          <span class="status-tag pending">待审核</span>
        </div>
        <div class="ops">
          <button class="btn small ok" onclick="moderate('review','${r.id}',true,this)">✓ 通过</button>
          <button class="btn small bad" onclick="moderate('review','${r.id}',false,this)">✗ 驳回</button>
        </div>
      </div>`).join('') : '<div class="empty">暂无待审核评价</div>'}
  </div>`;
}

async function moderate(kind, id, pass, btn){
  if(S.offline){ toast('离线演示模式无法审核'); return; }
  if(!S.isAdmin){ openAuthModal('login'); return; }

  const numericId = Number(id);
  if(btn){ btn.disabled = true; btn.textContent = '处理中…'; }
  try{
    await moderateItem(kind, numericId, pass ? 'approved' : 'rejected');
    $('#app').innerHTML = renderAdmin();
    updateHeaderState();
    toast(pass ? '已通过，内容现已公开' : '已驳回（不会公开展示）');
  }catch(e){
    toast('审核失败：' + e.message);
  }finally{
    if(btn){
      btn.disabled = false;
      btn.textContent = pass ? '✓ 通过' : '✗ 驳回';
    }
  }
}

/* =====================================================================
 * 路由启动
 * ===================================================================== */
function initPages(){
  if(PAGE_VIEW === 'chat'){
    renderHeader('chat');
    renderFooter();
    initChat(PAGE_Q);
    return;
  }

  if(PAGE_VIEW === 'admin'){
    renderHeader('admin');
    renderFooter();
    initAdmin();
    return;
  }

  if(PAGE_COURSE){
    renderHeader('home');
    renderFooter();
    initDetail(PAGE_COURSE);
    return;
  }

  /* 没有任何参数：回到首页 */
  location.replace('index.html');
}

$('#app').innerHTML = '<div class="boot-loading">正在连接数据库…</div>';
dataReady.then(initPages).catch(showBootError);
