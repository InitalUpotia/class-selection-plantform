/* =====================================================================
 * config.js —— 全局常量与基础工具
 * 所有页面/模块共享的配置都集中在这里：改维度、类别、标签、模型预设
 * 只需要改这一个文件。
 * ===================================================================== */

/* ---------- 基础工具 ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g,
  c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const day = n => Date.now() - n * 86400000;
const fmtDate = ts => new Date(ts).toLocaleDateString('zh-CN', {month:'2-digit', day:'2-digit'});
const avg = arr => arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : 0;
const f1 = n => (Math.round(n*10)/10).toFixed(1);

/* ---------- 评分维度（1-5，方向均为“越大越多/越强”） ---------- */
const DIMS = [
  ['diff','课程难度'], ['load','作业负担'], ['exam','考核严格'],
  ['gain','实用收获'], ['fun','趣味互动']
];
const DIM_HINTS = {
  diff:['轻松','硬核'], load:['很少','很多'], exam:['友好','严格'],
  gain:['一般','很大'], fun:['沉闷','有趣']
};

/* ---------- 课程类别与展示样式 ---------- */
const CATEGORIES = ['公共基础','专业课程','通识选修','思政课程'];
const CAT_BAR = {'公共基础':'public','专业课程':'major','通识选修':'elective','思政课程':'political'};
const CAT_ICON = {'公共基础':'📐','专业课程':'💻','通识选修':'🌟','思政课程':'📜'};

/* ---------- 评价标签 ---------- */
const REVIEW_TAGS = ['给分友好','干货满满','轻松有趣','有点硬核','作业适量','点名频繁','有小组作业','需要上台展示','开卷考试','有项目实践'];

/* ---------- 匿名身份词库 ---------- */
const ANON_A = ['夜跑的','赶due的','泡图书馆的','吃食堂二楼的','爱猫的','弹吉他的','早八冲刺的','打代码的'];
const ANON_B = ['橘子','海豚','月亮','松饼','海苔','拿铁','考拉','汤圆','云朵','竹子'];

/* ---------- 大模型服务商预设（OpenAI 兼容接口） ---------- */
const LLM_PRESETS = [
  { name:'DeepSeek（推荐）', base:'https://api.deepseek.com', model:'deepseek-chat', tip:'在 platform.deepseek.com 申请 Key，按量付费、很便宜' },
  { name:'硅基流动 SiliconFlow', base:'https://api.siliconflow.cn/v1', model:'deepseek-ai/DeepSeek-V3', tip:'' },
  { name:'通义千问（兼容模式）', base:'https://dashscope.aliyuncs.com/compatible-mode/v1', model:'qwen-plus', tip:'' },
  { name:'Moonshot（Kimi）', base:'https://api.moonshot.cn/v1', model:'moonshot-v1-8k', tip:'' },
  { name:'本机 Ollama（离线）', base:'http://localhost:11434/v1', model:'deepseek-r1:14b', tip:'需本机已运行 Ollama；Key 随便填，如 ollama' },
  { name:'自定义（OpenAI 兼容）', base:'', model:'', tip:'' },
];

/* 各类调用的输出 token 上限：防止回答跑飞（变慢/多花钱），也留足 JSON 完整输出的余量 */
const LLM_MAX_TOKENS = { summary: 1000, consult: 1200, test: 16 };
