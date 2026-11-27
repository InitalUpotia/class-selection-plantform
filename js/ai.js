/* =====================================================================
 * ai.js —— AI 业务层（云端调用 + 离线规则回退）
 *
 * 包含：
 *   · 课程 AI 总结（generateAISummary）
 *   · 口语化搜索理解（searchCourses，离线规则）
 *   · AI 选课咨询（consultReply → 云端 / localConsultReply 离线）
 *
 * 设计原则：云端模型是“增强”，离线规则永远可用；返回结果带 _source /
 * note 字段，界面据此如实标注内容来源。
 * ===================================================================== */

/* ---------- 情感词库：用于离线总结的高频词提取 ---------- */
const LEX = [
  ['给分友好',1],['给分好',1],['稳过',1],['轻松',1],['治愈',1],['享受',1],
  ['干货',1],['收获',1],['推荐',1],['强推',1],['有趣',1],['成就',1],['负责',1],['讲得清楚',1],['温柔',1],['开卷',1],['帮助很大',1],['喜欢',1],
  ['压分',-1],['作业量不小',-1],['作业多',-1],['点名',-1],['痛苦',-1],['社死',-1],
  ['闭卷',-1],['繁琐',-1],['很绕',-1],['变难',-1],['不简单',-1],['题库要刷',-1],['头秃',-1]
];

/* =====================================================================
 * 一、课程 AI 总结
 * ===================================================================== */

/* 离线规则总结：维度统计 + 关键词词频 + 模板化语句 */
function localGenerateAISummary(course, reviews){
  if(!reviews.length){
    return {
      empty:true,
      overview:'暂无已通过审核的评价。',
      keywords:[], pros:[], cons:[],
      audience:'等你来贡献第一条评价～'
    };
  }

  const d = {};
  DIMS.forEach(([k]) => d[k] = avg(reviews.map(r => r.dims[k])));
  const texts = reviews.map(r => r.text).join('。');

  /* 高频关键词（带情感倾向） */
  const counts = LEX.map(([w,p]) => [w, p, texts.split(w).length - 1])
    .filter(x => x[2] > 0)
    .sort((a,b) => b[2] - a[2])
    .slice(0, 6);

  const diffWord = d.diff>=4?'偏硬核':(d.diff>=3?'难度适中':'比较轻松');
  const loadWord = d.load>=4?'作业较多':(d.load>=3?'作业适量':'作业不多');
  const posi = counts.filter(c=>c[1]>0).length;
  const nega = counts.filter(c=>c[1]<0).length;
  const mood = posi>nega?'口碑偏好':(nega>posi?'吐槽较多':'褒贬不一');
  const overview = `基于 ${reviews.length} 条评价：这是一门${diffWord}、${loadWord}的课程，整体${mood}。`;

  const pros = [], cons = [];
  if(d.exam<=2) pros.push('给分相对友好（考核严格度 ' + f1(d.exam) + '/5）');
  if(d.gain>=4) pros.push('普遍反映收获扎实（实用收获 ' + f1(d.gain) + '/5）');
  if(d.fun>=4) pros.push('课堂氛围轻松有趣');
  if(d.diff<=2 && d.load<=2) pros.push('整体负担不重，适合学期任务重时搭配');
  if(counts.filter(c=>c[1]>0 && /推荐|强推/.test(c[0])).length) pros.push('多位同学明确表示推荐');

  if(d.load>=4) cons.push('作业量较大，需要预留固定时间');
  if(d.diff>=4) cons.push('内容偏硬核，建议先补基础或预留消化时间');
  if(d.exam>=4) cons.push('考核较严格（闭卷/题量较大）');
  if(counts.some(c=>c[1]<0 && c[0]==='点名')) cons.push('有同学提到点名较频繁，注意出勤');
  if(!pros.length) pros.push('评价样本还不多，暂无明显共性优点');
  if(!cons.length) cons.push('暂无明显共性问题（也可能评价样本还少）');

  const audience = [];
  if(d.gain>=4 && d.diff>=4) audience.push('想真正学到东西、能投入时间的同学；基础薄弱的同学建议先补前置知识');
  else if(d.gain>=4) audience.push('希望有实际收获、愿意跟着节奏走的同学');
  if(d.diff<=2 && d.exam<=2) audience.push('学期任务较重、希望合理分配精力的同学');
  if(d.fun>=4) audience.push('对课堂氛围和趣味性有要求的同学');
  if(!audience.length) audience.push('大多数同学都能适应');

  return {
    overview,
    keywords:counts,
    pros:pros.slice(0,3),
    cons:cons.slice(0,3),
    audience:audience.join('；')
  };
}

/* 缓存 key 带上模型名：换模型后自动重新生成 */
const summaryCacheKey = (c, rs) => `summary:${LLM.model}:${c.id}:${rs.length}:${rs.map(r => r.id).join(',')}`;
const latestSummaryKey = c => `latest:${LLM.model}:${c.id}`;

/* 云端总结：把全部评价发给模型，要求 JSON 输出 */
async function generateAISummary(course, reviews) {
  if (!reviews.length) {
    return { ...localGenerateAISummary(course, reviews), _source: 'local' };
  }

  const cacheKey = summaryCacheKey(course, reviews);
  S.aiCache = S.aiCache || {};
  if (S.aiCache[cacheKey]) return S.aiCache[cacheKey];

  const local = { ...localGenerateAISummary(course, reviews), _source: 'local' };
  if (!llmReady()) return local;

  const prompt = `
你是课程评价总结助手。根据以下评价，输出 JSON。
课程：${course.name}，老师：${course.teacher}，简介：${course.intro}
评价：${JSON.stringify(reviews.map(r => ({ dims: r.dims, text: r.text, tags: r.tags })))}

输出格式：
{
  "overview": "总体总结",
  "pros": ["优点1", "优点2"],
  "cons": ["注意点1", "注意点2"],
  "audience": "适合谁",
  "keywords": [["关键词", 1, 3], ["关键词", -1, 2]]
}
keywords 每项是 [词, 极性(1/-1), 出现次数]。
只输出 JSON。
`;

  try {
    const content = await callLLM(
      [{ role: 'user', content: prompt }],
      { json: true, maxTokens: LLM_MAX_TOKENS.summary }
    );
    const ai = parseJSON(content);

    const result = {
      overview: ai.overview || local.overview,
      pros: Array.isArray(ai.pros) ? ai.pros : local.pros,
      cons: Array.isArray(ai.cons) ? ai.cons : local.cons,
      audience: ai.audience || local.audience,
      keywords: Array.isArray(ai.keywords) ? ai.keywords : local.keywords,
      _source: 'llm'
    };

    S.aiCache[cacheKey] = result;
    S.aiCache[latestSummaryKey(course)] = result;
    saveAiCache();
    return result;
  } catch (e) {
    console.warn('AI 总结失败，使用本地规则', e);
    return { ...local, _err: e.message };
  }
}

/* =====================================================================
 * 二、搜索理解（离线规则，不依赖模型）
 * ===================================================================== */

const SYNONYMS = {
  '高数':'高等数学', '微积分':'高等数学', '数学':'高等数学',
  '程设':'程序设计', 'c语言':'C语言', '英语':'大学英语',
  '近代史':'史纲要', '心理':'心理健康'
};

/* 返回 null 表示未搜索；mode 供界面提示用（plain/expanded/none） */
function searchCourses(q){
  const key = q.trim();
  if(!key) return null;

  const lower = key.toLowerCase();
  const fields = c => [c.name, c.teacher, c.category, c.intro, ...(c.tags || [])]
    .map(f => String(f ?? '').toLowerCase());

  const plain = approvedCourses().filter(c => fields(c).some(f => f.includes(lower)));
  if(plain.length) return {hits: plain, mode: 'plain'};

  /* 未直接命中 → 同义词归一（一次性替换，避免“高数”→“高等高等数学”） */
  let norm = key;
  const hitKeys = Object.keys(SYNONYMS)
    .filter(k => norm.includes(k))
    .sort((a,b) => b.length - a.length);
  if(hitKeys.length){
    const re = new RegExp(hitKeys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'), 'g');
    norm = norm.replace(re, m => SYNONYMS[m]);
  }

  const normLower = norm.toLowerCase();
  const wantGeneral = /(通识|选修)/.test(key);
  const wantGrade = /(给分|高分|绩点|友好)/.test(key);

  const expanded = approvedCourses().filter(c => {
    if(fields(c).some(f => f.includes(normLower))) return true;
    if(wantGeneral && c.category === '通识选修') return true;
    if(wantGrade && (c.tags || []).includes('给分友好')) return true;
    return false;
  });

  if(expanded.length) return {hits: expanded, mode: 'expanded', norm};
  return {hits: [], mode: 'none', norm};
}

/* =====================================================================
 * 三、AI 选课咨询
 * ===================================================================== */

const SUBJECTS = [
  {re:/编程|代码|程序|计算机|写代码|软件/, kws:['C语言','数据结构','程序']},
  {re:/数学|高数|微积分/, kws:['数学']},
  {re:/物理/, kws:['物理']},
  {re:/英语|四级|六级/, kws:['英语']},
  {re:/电影|影视|看片/, kws:['电影']},
  {re:/心理|情绪|压力/, kws:['心理']},
  {re:/历史|近代史|史纲/, kws:['史','历史']},
  {re:/创业|商业/, kws:['创业']},
  {re:/法律|民法|维权/, kws:['民法','法律','维权']},
];

/* 云端咨询：把课程库与维度统计作为上下文交给模型 */
async function llmConsultReply(q) {
  const courses = approvedCourses();

  const context = courses.map(c => {
    const rs = approvedReviews(c.id);
    const d = {};
    DIMS.forEach(([k]) => d[k] = avg(rs.map(r => r.dims[k])));
    return {
      id: c.id,
      name: c.name,
      teacher: c.teacher,
      category: c.category,
      credit: c.credit,
      intro: c.intro,
      tags: c.tags,
      dims: d,
      reviewCount: rs.length,
      reviews: rs.slice(0, 5).map(r => r.text)
    };
  });

  const prompt = `
你是选课咨询助手。根据下面的课程库和课程评价回答用户问题。
课程库：${JSON.stringify(context)}
用户问题：${q}

请只输出 JSON，格式：
{
  "text": "你的回答",
  "courseIds": ["课程id"],
  "detail": [{"id": "课程id", "pct": 85, "why": ["匹配原因1", "匹配原因2"]}],
  "chips": ["追问1", "追问2"]
}
注意：courseIds 必须来自课程库中的 id。
`;

  const content = await callLLM(
    [{ role: 'user', content: prompt }],
    { json: true, maxTokens: LLM_MAX_TOKENS.consult }
  );
  const result = parseJSON(content);

  return {
    text: result.text || '我不太确定，换个说法再问我一次？',
    courseIds: Array.isArray(result.courseIds) ? result.courseIds : [],
    detail: Array.isArray(result.detail) ? result.detail : [],
    chips: Array.isArray(result.chips) ? result.chips : []
  };
}

/* 咨询入口：优先云端，失败或未配置则回退本地规则，并返回 note 供界面标注 */
async function consultReply(q) {
  if (llmReady()) {
    try {
      return await llmConsultReply(q);
    } catch (e) {
      console.warn('云端咨询失败，改用离线规则', e);
      const r = localConsultReply(q);
      r.note = '云端调用失败（' + e.message + '），以下为离线规则回答';
      return r;
    }
  }
  const r = localConsultReply(q);
  r.note = '未配置 API，以下为离线规则回答（点右上角「AI 设置」可接入大模型）';
  return r;
}

/* 离线规则版咨询：意图识别 + 打分推荐 */
function localConsultReply(q) {
  const courses = approvedCourses();
  const stat = c => {
    const rs = approvedReviews(c.id);
    const d = {};
    DIMS.forEach(([k]) => d[k] = avg(rs.map(r => r.dims[k])));
    return {d, n:rs.length};
  };
  const total = approvedReviews().length;

  /* ① 命中具体课程 → 给小结 */
  const hit = courses.find(c =>
    q.includes(c.name) ||
    q.includes(c.name.replace(/[（(].*?[)）]/g, '')) ||
    (c.name.length>3 && q.includes(c.name.slice(0,3)))
  );
  if(hit){
    const st = stat(hit);
    const sum = localGenerateAISummary(hit, approvedReviews(hit.id));
    return {
      text:`《${hit.name}》（${hit.teacher}｜${hit.category}）的 AI 小结：\n${sum.overview}\n适合：${sum.audience}${st.n<3?'\n（该课评价还较少，结论仅供参考）':''}`,
      courseIds:[hit.id],
      chips:[`${hit.name}给分怎么样？`,`和别的课比哪个轻松？`]
    };
  }

  /* ② 问候 */
  if(/^(你好|hi|hello|在吗|嗨)/i.test(q.trim())){
    return {
      text:`你好！告诉我你的需求就行，比如：\n· 想要给分好、作业少的通识课\n· 想学编程 / 数学 / 心理学方向的课\n· 直接问“《电影鉴赏》怎么样”`,
      courseIds:[],
      chips:['推荐几门轻松有趣的通识课','哪些课给分比较好？','想学编程怎么选？']
    };
  }

  /* ③ 意图识别 + 打分推荐 */
  const wants = [];
  if(/给分|分高|绩点|高分|友好|不压分/.test(q)) wants.push(['examLow','给分友好']);
  if(/轻松|闲|躺|水课|不累|压力小/.test(q)) wants.push(['easy','整体轻松']);
  if(/作业少|任务少|不写作业|事少/.test(q)) wants.push(['loadLow','作业少']);
  if(/学.{0,3}东西|收获|干货|扎实|提升|硬核/.test(q)) wants.push(['gainHigh','干货满满']);
  if(/有趣|好玩|氛围|不无聊/.test(q)) wants.push(['funHigh','有趣']);
  const subj = SUBJECTS.find(s => s.re.test(q));
  const wantGeneral = /(通识|选修)/.test(q);

  if(!wants.length && !subj && !wantGeneral){
    const hot = courses.map(c => ({c, st:stat(c)}))
      .sort((a,b) => recIndex(b.st) - recIndex(a.st))
      .slice(0,3);
    return {
      text:'我还没完全 get 到你的偏好，先给你看看同学们评价最不错的几门，也可以换个说法问我（比如加上“给分好”“作业少”“有趣”这类词）～',
      courseIds:hot.map(x=>x.c.id),
      chips:['推荐几门轻松有趣的通识课','哪些课给分比较好？','想学编程怎么选？']
    };
  }

  const scored = courses.map(c => {
    const st = stat(c);
    let s = 0;
    const why = [];
    const subHit = subj && (
      subj.kws.some(k => (c.name+c.category+(c.intro||'')+(c.tags||[]).join()).includes(k))
    );

    if(subHit){
      s += 3;
      why.push(subj.kws.find(k => (c.name+(c.intro||'')).includes(k)) || subj.kws[0] + '方向');
    }
    if(wantGeneral){
      if(c.category==='通识选修'){ s += 1.5; why.push('通识选修'); }
      else s -= 1.5;
    }
    wants.forEach(([w,label]) => {
      const ok = (w==='examLow'&&st.d.exam<=2.5) ||
                 (w==='easy'&&st.d.diff<=2.5&&st.d.load<=3) ||
                 (w==='loadLow'&&st.d.load<=2.5) ||
                 (w==='gainHigh'&&st.d.gain>=3.5) ||
                 (w==='funHigh'&&st.d.fun>=3.5);
      if(ok){ s += 1.5; why.push(label); }
    });
    if(st.n===0) s -= 2;

    return {c, st, s, why};
  }).filter(x => x.s > 0).sort((a,b) => b.s - a.s).slice(0,3);

  if(!scored.length){
    return {
      text:'现有课程库里暂时没有特别匹配的，可以去「课程广场」新建这门课，或过几天再来看看～',
      courseIds:[],
      chips:['推荐几门轻松有趣的通识课']
    };
  }

  const wantLabel = [...wants.map(w=>w[1]), ...(wantGeneral?['通识选修']:[])].join(' + ')
    || (subj ? subj.kws[0]+'方向' : '');

  return {
    text:`根据你的需求（${wantLabel}），我从 ${courses.length} 门课程、${total} 条评价中挑出这 ${scored.length} 门比较匹配的：\n点击卡片可查看 AI 总结与全部评价。${scored.some(x=>x.st.n<3)?'\n（部分课程评价样本较少，仅供参考）':''}`,
    courseIds: scored.map(x=>x.c.id),
    detail: scored.map(x => ({id:x.c.id, pct: Math.min(97, Math.round(70 + x.s*7)), why:x.why})),
    chips:['这几门哪个给分最好？','帮我看看它们的作业量','先看看《电影鉴赏》']
  };
}

/* “同学推荐指数”：由维度加权得出，用于卡片与默认排序 */
function recIndex(st){
  if(!st || !st.n) return 0;
  return st.d.gain*0.3 + st.d.fun*0.25 + (6-st.d.exam)*0.2
       + (6-st.d.load)*0.15 + (6-st.d.diff)*0.1;
}
