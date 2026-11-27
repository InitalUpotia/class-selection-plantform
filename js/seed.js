/* 离线兜底数据：课程名与评价来自 HDU-Digital-Media-Technology / HDU-Experience 公开资料整理。 */
const OFFLINE_SEED = {
  "courses": [
    {
      "id": "c1",
      "name": "高等数学B（上）",
      "teacher": "多位老师",
      "category": "公共基础",
      "credit": 4,
      "intro": "微积分基础：极限、导数、微分中值定理与积分。多数理工专业的必修基石。公开课程指南提醒：内容多、重修成本高，建议每周跟进度。（据公开课程指南整理）",
      "tags": [
        "有点硬核",
        "干货满满"
      ],
      "status": "approved"
    },
    {
      "id": "c2",
      "name": "高级C编程",
      "teacher": "多位老师",
      "category": "专业课程",
      "credit": 2,
      "intro": "使用 EasyX 图形库开发小游戏，期末完成一个自选项目，适合作为 C 语言之后的实践课。（据公开课程指南整理）",
      "tags": [
        "有项目实践",
        "游戏开发"
      ],
      "status": "approved"
    },
    {
      "id": "c3",
      "name": "网页前端技术",
      "teacher": "多位老师",
      "category": "专业课程",
      "credit": 2,
      "intro": "HTML/CSS/JavaScript 入门，平时作业不多，期末提交一个网页作品，强调“所写即所得”。（据公开课程指南整理）",
      "tags": [
        "有项目实践",
        "轻松"
      ],
      "status": "approved"
    },
    {
      "id": "c4",
      "name": "交互动画基础",
      "teacher": "多位老师",
      "category": "专业课程",
      "credit": 2,
      "intro": "使用 An 工具制作交互动画，期末完成一个动画/小游戏 mod 项目。（据公开课程指南整理）",
      "tags": [
        "有项目实践",
        "有点硬核"
      ],
      "status": "approved"
    },
    {
      "id": "c5",
      "name": "游戏程序设计",
      "teacher": "多位老师",
      "category": "专业课程",
      "credit": 3,
      "intro": "使用 SFML（C/C++）制作小游戏，包含控制台贪吃蛇、SFML 贪吃蛇、扫雷、俄罗斯方块等练习，期末 50% 平时 + 50% 期末。（据公开课程指南整理）",
      "tags": [
        "有项目实践",
        "有题库"
      ],
      "status": "approved"
    },
    {
      "id": "c6",
      "name": "跨文化交际",
      "teacher": "陈圣",
      "category": "通识选修",
      "credit": 2,
      "intro": "陈圣老师开设的通识选修，课堂气氛轻松，包含小作文、文化故事和期末口语交流，适合练英语表达。（据公开课程指南整理）",
      "tags": [
        "轻松有趣",
        "点名频繁"
      ],
      "status": "approved"
    },
    {
      "id": "c7",
      "name": "大学军事",
      "teacher": "多位老师",
      "category": "通识选修",
      "credit": 1,
      "intro": "军事理论通识课，网课 + 开卷考试，期末主要靠翻书。（据公开课程指南整理）",
      "tags": [
        "开卷考试",
        "轻松"
      ],
      "status": "approved"
    },
    {
      "id": "c8",
      "name": "毛泽东思想和中国特色社会主义理论体系概论",
      "teacher": "多位老师",
      "category": "思政课程",
      "credit": 3,
      "intro": "2020 入学时采用上机考试，复习题库来自课堂，平时分也占一定比例。（据公开课程指南整理）",
      "tags": [
        "上机考试",
        "需要背书"
      ],
      "status": "approved"
    },
    {
      "id": "c9",
      "name": "计算机网络",
      "teacher": "多位老师",
      "category": "专业课程",
      "credit": 3,
      "intro": "人艺数法学院开设，覆盖网络基础、TCP/IP、子网划分和实验，考试以选择题、大题为主。（据公开课程指南整理）",
      "tags": [
        "有题库",
        "有实验"
      ],
      "status": "approved"
    },
    {
      "id": "c10",
      "name": "操作系统课程设计",
      "teacher": "多位老师",
      "category": "专业课程",
      "credit": 2,
      "intro": "操作系统课程设计，项目以文件系统等实践为主，工作量较大。（据公开课程指南整理）",
      "tags": [
        "有项目实践",
        "有点硬核"
      ],
      "status": "approved"
    },
    {
      "id": "c11",
      "name": "游戏程序课程设计",
      "teacher": "多位老师",
      "category": "专业课程",
      "credit": 2,
      "intro": "游戏程序课程设计，用 SFML 完成一个小游戏，可参考示例项目。（据公开课程指南整理）",
      "tags": [
        "有项目实践",
        "有点硬核"
      ],
      "status": "approved"
    },
    {
      "id": "c12",
      "name": "人工智能导论",
      "teacher": "多位老师",
      "category": "专业课程",
      "credit": 2,
      "intro": "HDU-Experience 收录了 KNN、决策树、SVM、PyTorch 图像分类等作业和期末大作业资料，暂无公开评价。",
      "tags": [
        "有项目实践"
      ],
      "status": "approved"
    },
    {
      "id": "c13",
      "name": "数据结构",
      "teacher": "多位老师",
      "category": "专业课程",
      "credit": 4,
      "intro": "计算机类专业基础课，HDU-Experience 收录了数据结构相关复习资料，暂无公开评价。",
      "tags": [
        "干货满满"
      ],
      "status": "approved"
    },
    {
      "id": "c14",
      "name": "软件工程",
      "teacher": "多位老师",
      "category": "专业课程",
      "credit": 3,
      "intro": "HDU-Experience 收录了软件工程导论复习资料和期末试卷，暂无公开评价。",
      "tags": [
        "有题库"
      ],
      "status": "approved"
    },
    {
      "id": "c15",
      "name": "大学物理",
      "teacher": "多位老师",
      "category": "公共基础",
      "credit": 4,
      "intro": "公共基础课，HDU-Experience 收录了大学物理相关资料，暂无公开评价。",
      "tags": [
        "有点硬核"
      ],
      "status": "approved"
    },
    {
      "id": "c16",
      "name": "线性代数",
      "teacher": "多位老师",
      "category": "公共基础",
      "credit": 3,
      "intro": "公共基础课，HDU-Experience 收录了线性代数教材与习题资料，暂无公开评价。",
      "tags": [
        "干货满满"
      ],
      "status": "approved"
    },
    {
      "id": "c17",
      "name": "概率论与数理统计",
      "teacher": "多位老师",
      "category": "公共基础",
      "credit": 3,
      "intro": "公共基础课，HDU-Experience 收录了概率论与数理统计资料，暂无公开评价。",
      "tags": [
        "有点硬核"
      ],
      "status": "approved"
    },
    {
      "id": "c18",
      "name": "离散数学",
      "teacher": "多位老师",
      "category": "专业课程",
      "credit": 3,
      "intro": "计算机类专业基础课，HDU-Experience 收录了离散数学资料，暂无公开评价。",
      "tags": [
        "有点硬核"
      ],
      "status": "approved"
    },
    {
      "id": "c19",
      "name": "大学英语",
      "teacher": "多位老师",
      "category": "公共基础",
      "credit": 2,
      "intro": "公共基础课，HDU-Experience 收录了大学英语相关资料，暂无公开评价。",
      "tags": [],
      "status": "approved"
    },
    {
      "id": "c20",
      "name": "心理健康",
      "teacher": "多位老师",
      "category": "通识选修",
      "credit": 1,
      "intro": "通识选修课，HDU-Experience 收录了心理健康相关资料，暂无公开评价。",
      "tags": [
        "轻松有趣"
      ],
      "status": "approved"
    },
    {
      "id": "c21",
      "name": "数字图像处理",
      "teacher": "多位老师",
      "category": "专业课程",
      "credit": 2,
      "intro": "HDU-Experience 收录了数字图像处理相关资料，暂无公开评价。",
      "tags": [
        "有项目实践"
      ],
      "status": "pending"
    }
  ],
  "reviews": [
    {
      "courseId": "c1",
      "anonId": "指南整理#01",
      "dims": {
        "diff": 5,
        "load": 4,
        "exam": 4,
        "gain": 5,
        "fun": 2
      },
      "text": "公开课程指南对高数B的第一条建议就是认真学，重修成本不低。课程内容多、节奏快，极限、导数、积分一环扣一环，建议每周跟进度，课后题及时做，别把希望都放在考前突击。",
      "tags": [
        "有点硬核",
        "干货满满"
      ],
      "time": 1791729923238,
      "status": "approved"
    },
    {
      "courseId": "c2",
      "anonId": "指南整理#02",
      "dims": {
        "diff": 3,
        "load": 3,
        "exam": 3,
        "gain": 4,
        "fun": 5
      },
      "text": "课程用 EasyX 图形库做小游戏，期末是自选项目。平时作业不算多，但项目要自己花时间；有同学做黄金矿工期末拿到 80 分。适合喜欢动手、想体验完整小项目的人。",
      "tags": [
        "有项目实践",
        "干货满满"
      ],
      "time": 1792161923238,
      "status": "approved"
    },
    {
      "courseId": "c3",
      "anonId": "指南整理#03",
      "dims": {
        "diff": 2,
        "load": 2,
        "exam": 2,
        "gain": 4,
        "fun": 4
      },
      "text": "所写即所得，能很快看到自己做的页面，比较有成就感。老师人比较和善，平时作业不多，期末交一个网页作品；公开指南里有人期末拿到 90 分。适合想入门前端的同学。",
      "tags": [
        "有项目实践",
        "轻松有趣"
      ],
      "time": 1792334723238,
      "status": "approved"
    },
    {
      "courseId": "c4",
      "anonId": "指南整理#04",
      "dims": {
        "diff": 3,
        "load": 3,
        "exam": 3,
        "gain": 2,
        "fun": 2
      },
      "text": "课程主要用 An 工具做交互动画，期末是植物大战僵尸 mod 之类的项目。公开指南对这门课的评价比较低，觉得工具和内容偏老旧；如果对动画本身没兴趣，可能会觉得投入产出比一般。",
      "tags": [
        "有项目实践",
        "有点硬核"
      ],
      "time": 1792593923238,
      "status": "approved"
    },
    {
      "courseId": "c5",
      "anonId": "指南整理#05",
      "dims": {
        "diff": 3,
        "load": 3,
        "exam": 3,
        "gain": 4,
        "fun": 4
      },
      "text": "用 SFML（C/C++）做小游戏，期末成绩 50% 平时 + 50% 期末，期末低于 60 要补考。考试很多来自课堂例题，平时网上题目也要认真做。适合想积累游戏项目经验、愿意自己补代码的人。",
      "tags": [
        "有项目实践",
        "有题库"
      ],
      "time": 1793025923238,
      "status": "approved"
    },
    {
      "courseId": "c6",
      "anonId": "指南整理#06",
      "dims": {
        "diff": 2,
        "load": 3,
        "exam": 2,
        "gain": 3,
        "fun": 4
      },
      "text": "陈圣老师的课气氛轻松，但次次点到；平时有两次 120 词左右的小作文，期中写 800 词左右的文化故事，期末和外国人交谈或自编自导。公开指南里有人最终拿到 91 分。适合愿意开口、想练英语的同学。",
      "tags": [
        "轻松有趣",
        "点名频繁"
      ],
      "time": 1793198723238,
      "status": "approved"
    },
    {
      "courseId": "c7",
      "anonId": "指南整理#07",
      "dims": {
        "diff": 1,
        "load": 1,
        "exam": 1,
        "gain": 2,
        "fun": 2
      },
      "text": "网课答案网上基本都能找到，期末开卷考试，主要靠翻书。平时投入很少，适合用来平衡学分；如果期待系统的军事理论训练，可能会觉得内容比较浅。",
      "tags": [
        "开卷考试",
        "轻松有趣"
      ],
      "time": 1793457923238,
      "status": "approved"
    },
    {
      "courseId": "c8",
      "anonId": "待审核同学#01",
      "dims": {
        "diff": 2,
        "load": 2,
        "exam": 3,
        "gain": 3,
        "fun": 2
      },
      "text": "2020 入学时采用上机考试，题目不少来自老师给的课堂题库；把复习题刷熟会有帮助。平时分也重要，别缺勤。",
      "tags": [
        "上机考试",
        "需要背书"
      ],
      "time": 1795531523238,
      "status": "pending"
    },
    {
      "courseId": "c9",
      "anonId": "指南整理#08",
      "dims": {
        "diff": 2,
        "load": 2,
        "exam": 2,
        "gain": 3,
        "fun": 2
      },
      "text": "人艺数法学院开设的计算机网络，考试相对简单；选择和多选很多来自平时练习题，大题考 TCP/IP 三次握手/四次挥手和实验里的子网划分。把题库和实验弄懂，复习压力不大。",
      "tags": [
        "有题库",
        "有实验"
      ],
      "time": 1793889923238,
      "status": "approved"
    },
    {
      "courseId": "c10",
      "anonId": "指南整理#09",
      "dims": {
        "diff": 4,
        "load": 4,
        "exam": 3,
        "gain": 4,
        "fun": 1
      },
      "text": "课程设计要做文件系统之类的项目，公开指南的评价比较负面，工作量不小。适合想认真补操作系统实践的人，但要预留充足时间，别拖到期末。",
      "tags": [
        "有项目实践",
        "有点硬核"
      ],
      "time": 1794062723238,
      "status": "approved"
    },
    {
      "courseId": "c11",
      "anonId": "指南整理#10",
      "dims": {
        "diff": 3,
        "load": 3,
        "exam": 2,
        "gain": 3,
        "fun": 4
      },
      "text": "用 SFML 做一个小游戏，可以参考老师或学长给的示例。项目自由度比较高，想做得完整需要自己补不少内容；适合已经有一定 C/C++ 基础、想练手的人。",
      "tags": [
        "有项目实践",
        "有点硬核"
      ],
      "time": 1794321923238,
      "status": "approved"
    }
  ]
};
