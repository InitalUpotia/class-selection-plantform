/* =====================================================================
 * data.js —— 数据层：后端 hydrate + 本地附加数据
 *
 * 业务数据（用户/课程/评价）来自 FastAPI + SQLite；
 * 聊天记录、AI 总结缓存、大模型 Key 仍保存在浏览器本地。
 * 后端不可用时进入“离线只读演示”，用内置 seedData() 兜底。
 * ===================================================================== */

const CHAT_KEY = 'coursehub_chats_v1';
const AI_CACHE_KEY = 'coursehub_ai_cache_v1';
const LEGACY_KEY = 'coursehub_demo_v1';   // v0.3/v0.4 旧数据，仅用于读聊天与 AI 缓存

/* 先给安全默认值：dataReady 之前任何误调用都不会崩 */
let S = {
  user: { anonId: '…' },
  courses: [],
  reviews: [],
  chats: [],
  aiCache: {},
  stats: { approvedCourses: 0, approvedReviews: 0, pending: 0 },
  isAdmin: false,
  offline: false
};

/* 匿名身份生成：形容词 + 名词 + 编号 */
function genAnon(){
  return ANON_A[Math.random()*ANON_A.length|0] + ANON_B[Math.random()*ANON_B.length|0]
    + '#' + Math.random().toString(16).slice(2,6).toUpperCase();
}

/* ---------- 种子数据（离线兜底） ---------- */
function seedData(){
  const base = (typeof OFFLINE_SEED !== 'undefined')
    ? OFFLINE_SEED
    : { courses: [], reviews: [] };
  const seed = JSON.parse(JSON.stringify(base));

  return {
    user: { anonId: genAnon(), createdAt: Date.now() },
    courses: seed.courses || [],
    reviews: seed.reviews || [],
    chats: [
      { role:'bot', text:'你好呀，我是选课咨询助手 ✦\n我可以根据公开课程评价，帮你挑课、看课、避坑。\n试试下面的问题，或者直接问我～' }
    ],
    aiCache: {}
  };
}

/* ---------- 本地附加数据（聊天记录 / AI 缓存） ---------- */
function readJSON(key, fallback){
  try{
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  }catch(e){
    return fallback;
  }
}

function loadLocalExtras(){
  const legacy = readJSON(LEGACY_KEY, null);
  const legacyChats = legacy && Array.isArray(legacy.chats) ? legacy.chats : null;
  const legacyCache = legacy && legacy.aiCache ? legacy.aiCache : null;

  S.chats = readJSON(CHAT_KEY, null) || legacyChats || seedData().chats;
  S.aiCache = readJSON(AI_CACHE_KEY, null) || legacyCache || {};
}

function saveChats(){
  try { localStorage.setItem(CHAT_KEY, JSON.stringify(S.chats)); }
  catch(e) { console.warn('聊天记录保存失败', e); }
}

function saveAiCache(){
  try { localStorage.setItem(AI_CACHE_KEY, JSON.stringify(S.aiCache || {})); }
  catch(e) { console.warn('AI 缓存保存失败', e); }
}

/* ---------- 从后端 hydrate ---------- */
let hydrateAttempt = 0;

async function refreshBootstrap(){
  const data = await apiFetch('/api/bootstrap');

  S.user = data.user;
  S.courses = data.courses;
  S.reviews = data.reviews;
  S.stats = data.stats;
  S.isAdmin = !!data.isAdmin || (data.user && data.user.role === 'admin');
  S.offline = false;
  return S;
}

async function hydrate(){
  loadLocalExtras();

  try{
    if(!authToken){
      const created = await apiFetch('/api/users/anonymous', {
        method: 'POST',
        auth: false
      });
      setAuthToken(created.token);
    }
    return await refreshBootstrap();
  }catch(e){
    /* token 失效（例如数据库被重置）→ 换一个新的匿名身份重试一次 */
    if(e.status === 401 && hydrateAttempt < 1){
      hydrateAttempt++;
      setAuthToken('');
      return hydrate();
    }

    console.warn('后端不可用，进入离线只读演示', e);
    const seed = seedData();
    S.user = seed.user;
    S.courses = seed.courses;
    S.reviews = seed.reviews;
    S.stats = {
      approvedCourses: seed.courses.filter(c => c.status === 'approved').length,
      approvedReviews: seed.reviews.filter(r => r.status === 'approved' && !r.parentId).length,
      pending: seed.courses.filter(c => c.status === 'pending').length
             + seed.reviews.filter(r => r.status === 'pending').length
    };
    S.isAdmin = false;
    S.offline = true;
    if(!S.chats.length) S.chats = seed.chats;
    return S;
  }
}

/* 页面脚本用 dataReady.then(...) 启动，避免经典脚本的 top-level await */
const dataReady = hydrate();

/* ---------- 账号 ---------- */
async function registerAccount(username, password, nickname){
  const result = await authRegister(username, password, nickname);
  await refreshBootstrap();
  return result.user;
}

async function loginAccount(username, password){
  const result = await authLogin(username, password);
  await refreshBootstrap();
  return result.user;
}

async function logoutAccount(){
  await authLogout();
  S.user = { anonId: '…', username: null, role: 'user' };
  S.isAdmin = false;
}

async function updateProfile(payload){
  const user = await authUpdateProfile(payload);
  S.user = user;
  S.isAdmin = user.role === 'admin';
  return user;
}

/* ---------- 常用查询 ---------- */
const approvedCourses = () => S.courses.filter(c => c.status === 'approved');

/* 顶层评价：回复不参与平均分、雷达图和 AI 总结 */
const approvedReviews = cid => S.reviews.filter(r =>
  r.status === 'approved' && !r.parentId && (!cid || r.courseId === cid)
);

const repliesFor = reviewId => S.reviews.filter(r =>
  r.status === 'approved' && r.parentId === reviewId
);

const pendingCount = () => S.stats.pending || 0;

function recomputeStats(){
  S.stats = {
    approvedCourses: S.courses.filter(c => c.status === 'approved').length,
    approvedReviews: S.reviews.filter(r => r.status === 'approved' && !r.parentId).length,
    pending: S.isAdmin
      ? S.courses.filter(c => c.status === 'pending').length
        + S.reviews.filter(r => r.status === 'pending').length
      : 0
  };
}

/* ---------- 写接口（全部由服务端决定 id/status/时间） ---------- */
function ensureOnline(){
  if(S.offline) throw new Error('当前为离线演示模式，无法保存数据');
}

async function createCourse(payload){
  ensureOnline();
  const course = await apiFetch('/api/courses', { method: 'POST', body: payload });
  S.courses.push(course);
  recomputeStats();
  return course;
}

async function createReview(courseId, payload){
  ensureOnline();
  const review = await apiFetch(`/api/courses/${courseId}/reviews`, {
    method: 'POST',
    body: payload
  });
  S.reviews.push(review);
  recomputeStats();
  return review;
}

async function createReply(reviewId, text){
  ensureOnline();
  const reply = await apiFetch(`/api/reviews/${reviewId}/replies`, {
    method: 'POST',
    body: { text }
  });
  S.reviews.push(reply);
  recomputeStats();
  return reply;
}

async function moderateItem(kind, id, status){
  ensureOnline();
  const path = kind === 'course'
    ? `/api/admin/courses/${id}`
    : `/api/admin/reviews/${id}`;
  const updated = await apiFetch(path, {
    method: 'PATCH',
    body: { status }
  });

  const arr = kind === 'course' ? S.courses : S.reviews;
  const index = arr.findIndex(item => item.id === id);
  if(index >= 0) arr[index] = { ...arr[index], ...updated };
  recomputeStats();
  return updated;
}

async function updateAnonId(anonId){
  ensureOnline();
  const user = await apiFetch('/api/users/me', {
    method: 'PATCH',
    body: { anonId }
  });
  S.user = user;
  return user;
}

async function resetAll(){
  ensureOnline();
  await apiFetch('/api/admin/reset', { method: 'POST' });

  localStorage.removeItem(CHAT_KEY);
  localStorage.removeItem(AI_CACHE_KEY);
  localStorage.removeItem(LEGACY_KEY);
  setAuthToken('');

  const seed = seedData();
  S.chats = seed.chats;
  S.aiCache = {};
}

async function resetData(){
  if(S.offline){ toast('离线演示模式无法重置数据'); return; }

  if(!S.isAdmin){
    if(typeof openAuthModal === 'function'){
      openAuthModal('login');
      toast('请先以管理员账号登录，再重置演示数据');
    } else {
      toast('请先以管理员账号登录');
    }
    return;
  }

  if(!confirm('确定重置全部演示数据？当前修改将丢失。')) return;

  try{
    await resetAll();
    toast('已重置，正在刷新…');
    setTimeout(() => { location.href = 'index.html'; }, 400);
  }catch(e){
    toast('重置失败：' + e.message);
  }
}

/* 页面脚本加载后等待 dataReady 即可 */
