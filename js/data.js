/* =====================================================================
 * data.js —— 演示数据、匿名身份与 localStorage 存取
 * 数据只保存在浏览器本地，换电脑/清缓存后回到种子数据。
 * localStorage key 与 v0.3 保持一致，升级版本不会丢失已有演示数据。
 * ===================================================================== */

const LS_KEY = 'coursehub_demo_v1';
let S;

/* 匿名身份生成：形容词 + 名词 + 编号 */
function genAnon(){
  return ANON_A[Math.random()*ANON_A.length|0] + ANON_B[Math.random()*ANON_B.length|0]
    + '#' + Math.random().toString(16).slice(2,6).toUpperCase();
}

/* ---------- 种子数据 ---------- */
function seedData(){
  const R = (courseId, d, text, tags, who, days) =>
    ({id:uid(), courseId, anonId:who, dims:d, text, tags, time:day(days), status:'approved'});
  const courses = [
    {id:'c1', name:'高等数学A（上）', teacher:'李明远', category:'公共基础', credit:4,
     intro:'微积分基础：极限、导数、微分中值定理与积分。多数理工专业的必修基石。',
     tags:['有点硬核','干货满满'], status:'approved'},
    {id:'c2', name:'C语言程序设计', teacher:'王雪', category:'专业课程', credit:3,
     intro:'从变量与流程控制讲到指针与结构体，结课需完成一个小型程序设计项目。',
     tags:['干货满满','有项目实践','给分友好'], status:'approved'},
    {id:'c3', name:'大学英语（二）', teacher:'陈晨', category:'公共基础', credit:2,
     intro:'综合英语+听说训练，含课前小组展示（pre）。', tags:['有pre展示','轻松'], status:'approved'},
    {id:'c4', name:'电影鉴赏', teacher:'周文彬', category:'通识选修', credit:1.5,
     intro:'一学期约十二部中外影片，穿插镜头语言与影史讲解，考核为观影随笔+小组分享。',
     tags:['轻松有趣','给分友好'], status:'approved'},
    {id:'c5', name:'心理健康与调适', teacher:'刘静', category:'通识选修', credit:1,
     intro:'自我认知、情绪管理、人际沟通专题，含团体活动与心理测评，考核开卷。',
     tags:['轻松有趣','开卷考试'], status:'approved'},
    {id:'c6', name:'中国近现代史纲要', teacher:'高翔', category:'思政课程', credit:3,
     intro:'1840年至今的历史脉络与主线，考核含小组课题、读书报告与闭卷期末。',
     tags:['有小组作业','需要背书'], status:'approved'},
    {id:'c7', name:'大学物理（上）', teacher:'赵磊', category:'公共基础', credit:4,
     intro:'力学与热学：质点运动、刚体、气体动理论与热力学定律。', tags:['有点硬核'], status:'approved'},
    {id:'c8', name:'创新创业基础', teacher:'孙倩', category:'通识选修', credit:1.5,
     intro:'以小组为单位完成商业计划书撰写与路演展示，了解创业基本流程。',
     tags:['有小组作业','需要上台展示'], status:'approved'},
    {id:'c9', name:'数据结构与算法', teacher:'吴昊', category:'专业课程', credit:4,
     intro:'线性表、树、图、查找与排序；平时 OJ 刷题，期末含上机考试。',
     tags:['有点硬核','干货满满','作业较多'], status:'approved'},
    /* 待审核课程（演示“新建课程→人工审核”流程） */
    {id:'cp1', name:'民法与生活', teacher:'张帆', category:'通识选修', credit:2,
     intro:'从租房押金、兼职欠薪、网购纠纷等身边案例出发讲解民法，普及合同与维权常识。',
     tags:['干货满满','轻松有趣'], status:'pending', createdAt:day(1)},
  ];
  const reviews = [
    R('c1',{diff:5,load:4,exam:4,gain:5,fun:2},'内容很硬核，极限微分一路推过来，期末卷子不简单，但跟着老师节奏走收获很大，建议每节课后及时刷题。',['有点硬核','干货满满'],'夜跑的橘子#3F27',22),
    R('c1',{diff:4,load:3,exam:3,gain:4,fun:3},'老师讲得清楚，板书工整。平时分占比高，认真交作业期末不会太惨。',['给分友好'],'赶due的拿铁#A81C',19),
    R('c1',{diff:5,load:5,exam:5,gain:4,fun:1},'作业量不小，每周都有习题册，期末周很痛苦，但对后面专业课帮助很大，逃不掉的。',['有点硬核','作业适量'],'泡图书馆的考拉#9D02',12),
    R('c2',{diff:3,load:4,exam:3,gain:5,fun:4},'上机课写代码很有意思，从 hello world 到结课小游戏，成就感拉满。',['干货满满','有项目实践'],'打代码的云朵#5B7E',25),
    R('c2',{diff:4,load:4,exam:3,gain:5,fun:3},'指针和链表刚开始很绕，多画图就懂了。结课要做一个小项目，建议早点开始，别拖到最后两周。',['有点硬核','干货满满'],'早八冲刺的海豚#C4A9',18),
    R('c2',{diff:3,load:3,exam:2,gain:4,fun:4},'给分友好，平时作业认真做基本稳过。想深入的话还需要课外自学。',['给分友好'],'吃食堂二楼的汤圆#77B1',9),
    R('c3',{diff:2,load:2,exam:3,gain:3,fun:3},'课上小组讨论比较多，四级过了的话基本没压力，把 pre 准备好就行。',['有pre展示'],'爱猫的月亮#2E90',20),
    R('c3',{diff:2,load:3,exam:3,gain:3,fun:2},'有课前 pre，要提前准备 PPT。平时分重要，别缺勤，点名比较勤。',['有pre展示','点名频繁'],'赶due的拿铁#A81C',14),
    R('c3',{diff:3,load:2,exam:2,gain:3,fun:4},'老师人很温柔，课堂氛围轻松，偶尔看电影学英语，很治愈。',['给分友好','轻松有趣'],'夜跑的橘子#3F27',7),
    R('c4',{diff:1,load:1,exam:1,gain:3,fun:5},'一学期看十几部电影，写两篇观影感，期末小组展示。纯粹享受，强推！',['轻松有趣','给分友好'],'弹吉他的海苔#D330',30),
    R('c4',{diff:1,load:1,exam:2,gain:4,fun:5},'老师会讲镜头语言和幕后故事，上完再看电影眼睛都不一样了。',['干货满满','轻松有趣'],'泡图书馆的考拉#9D02',16),
    R('c4',{diff:1,load:2,exam:1,gain:3,fun:4},'抢课秒没的课，手速要快。任务不多，适合用来平衡学分和心情。',['轻松有趣'],'吃食堂二楼的汤圆#77B1',5),
    R('c5',{diff:1,load:1,exam:2,gain:4,fun:4},'会做团体活动和心理测评，了解自己挺有意思，考试开卷，压力不大。',['开卷考试','轻松有趣'],'爱猫的月亮#2E90',28),
    R('c5',{diff:1,load:1,exam:1,gain:3,fun:3},'很治愈的课，适合用来平衡学分和心情。',['轻松有趣','给分友好'],'早八冲刺的海豚#C4A9',15),
    R('c5',{diff:1,load:2,exam:2,gain:4,fun:4},'有一次小组情景剧展示，社恐慎选，其他都好。',['有小组作业','需要上台展示'],'打代码的云朵#5B7E',6),
    R('c6',{diff:2,load:2,exam:3,gain:4,fun:3},'老师讲课像讲故事，笔记要自己整理，期末要背的量不小。',['需要背书','干货满满'],'夜跑的橘子#3F27',26),
    R('c6',{diff:2,load:3,exam:3,gain:3,fun:2},'有小组课题展示和读书报告，事情不算少，但认真做分不低。',['有小组作业'],'赶due的拿铁#A81C',13),
    R('c6',{diff:2,load:2,exam:4,gain:3,fun:3},'期末闭卷，题库要刷。平时分给得不错。',['需要背书'],'吃食堂二楼的汤圆#77B1',8),
    R('c7',{diff:4,load:4,exam:4,gain:4,fun:2},'力学部分和高中衔接还行，热学开始变难。习题课一定要去，收获很大。',['有点硬核','干货满满'],'泡图书馆的考拉#9D02',24),
    R('c7',{diff:4,load:3,exam:3,gain:3,fun:2},'公式很多，推导要跟住。期末卷比平时作业难，给分一般。',['有点硬核'],'打代码的云朵#5B7E',17),
    R('c7',{diff:5,load:4,exam:4,gain:4,fun:2},'挺硬的课，但老师答疑很负责，搞懂了很有成就感。',['有点硬核','干货满满'],'早八冲刺的海豚#C4A9',10),
    R('c8',{diff:1,load:3,exam:2,gain:3,fun:3},'要写商业计划书和路演，小组作业为主，选好队友很重要。',['有小组作业','需要上台展示'],'弹吉他的海苔#D330',21),
    R('c8',{diff:1,load:2,exam:2,gain:3,fun:3},'能了解创业流程，路演有点社死但锻炼人。',['需要上台展示'],'爱猫的月亮#2E90',11),
    R('c8',{diff:1,load:3,exam:3,gain:2,fun:2},'文案工作偏多，对这个方向没兴趣的话会觉得繁琐。',['有小组作业'],'吃食堂二楼的汤圆#77B1',4),
    R('c9',{diff:5,load:5,exam:4,gain:5,fun:3},'计算机专业的看家课，刷题刷到头秃，但找实习面经全靠它。',['有点硬核','干货满满','作业适量'],'打代码的云朵#5B7E',29),
    R('c9',{diff:5,load:4,exam:4,gain:5,fun:3},'期末有上机考试，平时有 OJ 作业。建议和同学组队讨论，一个人硬刚很痛苦。',['有点硬核','干货满满'],'泡图书馆的考拉#9D02',23),
    R('c9',{diff:4,load:4,exam:3,gain:5,fun:4},'学完再看别人的代码像开了新世界，值。',['干货满满'],'夜跑的橘子#3F27',13),
    /* 待审核评价（演示“上传评价→人工审核”流程） */
    {...R('c4',{diff:1,load:1,exam:1,gain:5,fun:5},'这学期最喜欢的课，没有之一！看片还能拿学分，观影感老师会认真写评语，强烈推荐给所有想放松又想有收获的同学。',['轻松有趣','给分友好'],'弹吉他的海苔#D330',1), status:'pending'},
  ];
  return {
    user:{anonId: genAnon(), createdAt: Date.now()},
    courses, reviews,
    chats:[
      {role:'bot', text:'你好呀，我是选课咨询助手 ✦\n我可以根据同学们上传的真实评价，帮你挑课、看课、避坑。\n试试下面的问题，或者直接问我～'}
    ],
    aiCache:{}
  };
}

/* ---------- 存取 ---------- */
function load(){
  try{
    const raw = localStorage.getItem(LS_KEY);
    if(raw){
      S = JSON.parse(raw);
      S.aiCache = S.aiCache || {};
      S.chats = S.chats || [];
      return;
    }
  }catch(e){ /* 数据损坏则重置 */ }
  S = seedData(); save();
}
function save(){
  const {user, courses, reviews, chats, aiCache} = S;
  try{
    localStorage.setItem(LS_KEY, JSON.stringify({user, courses, reviews, chats, aiCache}));
  }catch(e){
    console.warn('localStorage 写入失败', e);
  }
}
function resetData(){
  if(confirm('确定重置全部演示数据？当前修改将丢失。')){
    localStorage.removeItem(LS_KEY);
    location.href = 'index.html';
  }
}

/* ---------- 常用查询 ---------- */
const approvedCourses = () => S.courses.filter(c => c.status === 'approved');
const approvedReviews = cid => S.reviews.filter(r => r.status === 'approved' && (!cid || r.courseId === cid));
const pendingCount = () =>
  S.courses.filter(c => c.status === 'pending').length +
  S.reviews.filter(r => r.status === 'pending').length;

/* 页面脚本加载后可直接使用 S */
load();
// ================= 用户登录注册模块 =================
const USER_KEY = 'coursehub_users_v1';
const CURRENT_USER_KEY = 'coursehub_current_user_v1';

// 初始化默认用户（如果没有数据的话）
function initUsers() {
  let users = JSON.parse(localStorage.getItem(USER_KEY));
  if (!users) {
    users = [
      { username: 'admin', password: btoa('123456'), role: 'admin', nickname: '管理员' }
    ];
    localStorage.setItem(USER_KEY, JSON.stringify(users));
  }
}
initUsers();

// 获取所有用户
function getUsers() {
  return JSON.parse(localStorage.getItem(USER_KEY)) || [];
}

// 注册新用户
function registerUser(username, password, nickname) {
  const users = getUsers();
  if (users.find(u => u.username === username)) {
    return { success: false, msg: '用户名已存在' };
  }
  users.push({
    username: username,
    password: btoa(password), // 简单混淆（注意：纯前端无法真正加密）
    role: 'user',
    nickname: nickname || username
  });
  localStorage.setItem(USER_KEY, JSON.stringify(users));
  return { success: true, msg: '注册成功' };
}

// 登录校验
function loginUser(username, password) {
  const users = getUsers();
  const user = users.find(u => u.username === username && u.password === btoa(password));
  if (user) {
    // 登录成功，保存当前状态（不保存密码）
    const sessionUser = { username: user.username, role: user.role, nickname: user.nickname };
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(sessionUser));
    return { success: true, user: sessionUser };
  }
  return { success: false, msg: '用户名或密码错误' };
}

// 获取当前登录用户
function getCurrentUser() {
  return JSON.parse(localStorage.getItem(CURRENT_USER_KEY));
}

// 退出登录
function logoutUser() {
  localStorage.removeItem(CURRENT_USER_KEY);
}