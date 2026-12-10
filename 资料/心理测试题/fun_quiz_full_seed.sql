-- =============================================================
-- 趣味玩法题库 · 建表 + 种子 SQL（合并版）
-- 版本：v0.1  日期：2026-12-09
-- 覆盖：考前体质图鉴 / 职场内耗动物图鉴 / 维度题库(换位思考雷达) / 互测对照 / 勋章
-- 方言：MySQL 8.0+  (utf8mb4)  若用 PostgreSQL/SQLServer 见文件末尾备注
-- 说明：类型 key 全程小写下划线；选项 value == 类型 key；维度题 1~5 分制
-- =============================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- -------------------------------------------------------------
-- 1. 建表
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `quiz` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `quiz_id`       VARCHAR(64)  NOT NULL COMMENT '英文key, 如 exam_constitution',
  `name`          VARCHAR(128) NOT NULL,
  `kind`          VARCHAR(32)  NOT NULL COMMENT 'type_match | dimension_sum',
  `intro`         VARCHAR(255) DEFAULT NULL,
  `type_count`    TINYINT UNSIGNED DEFAULT 0,
  `question_count` TINYINT UNSIGNED DEFAULT 0,
  `price`         DECIMAL(8,2) DEFAULT 0.00,
  `disclaimer`    VARCHAR(255) DEFAULT '本测评仅用于自我状态了解，不构成医学诊断。',
  `status`        TINYINT DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_quiz_id` (`quiz_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='测评主表';

CREATE TABLE IF NOT EXISTS `quiz_type` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `quiz_id`     VARCHAR(64)  NOT NULL,
  `type_key`    VARCHAR(64)  NOT NULL,
  `type_name`   VARCHAR(64)  NOT NULL,
  `emoji`       VARCHAR(16)  DEFAULT NULL,
  `theme_color` VARCHAR(32)  DEFAULT NULL,
  `tagline`     VARCHAR(255) DEFAULT NULL,
  `description` VARCHAR(512) DEFAULT NULL,
  `common_shows`  JSON DEFAULT NULL COMMENT '常见表现3条',
  `strengths`     JSON DEFAULT NULL COMMENT '优势2~3条',
  `suggestions`   JSON DEFAULT NULL COMMENT '小建议2~3条',
  `cover_prompt`  VARCHAR(512) DEFAULT NULL COMMENT '生图提示词',
  `sort`          TINYINT DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_quiz_type` (`quiz_id`,`type_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='趣味测评类型卡';

CREATE TABLE IF NOT EXISTS `quiz_question` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `quiz_id`     VARCHAR(64)  NOT NULL,
  `qno`         TINYINT UNSIGNED NOT NULL,
  `dimension_key` VARCHAR(64) DEFAULT NULL COMMENT '维度题归属维度; 趣味题为NULL',
  `stem`        VARCHAR(512) NOT NULL,
  `qtype`       VARCHAR(16)  NOT NULL DEFAULT 'single' COMMENT 'single | multi(不计分)',
  `reverse`     TINYINT DEFAULT 0 COMMENT '反向题标记',
  `scored`      TINYINT DEFAULT 1 COMMENT '是否计入计分(安全题=0)',
  `options`     JSON NOT NULL COMMENT '[{label,value,score}] value=类型key 或 分值',
  PRIMARY KEY (`id`),
  KEY `idx_quiz_qno` (`quiz_id`,`qno`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='题目';

CREATE TABLE IF NOT EXISTS `dimension` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `quiz_id`       VARCHAR(64)  NOT NULL,
  `dimension_key` VARCHAR(64)  NOT NULL,
  `dimension_name` VARCHAR(64) NOT NULL,
  `desc_text`     VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_dim` (`quiz_id`,`dimension_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='维度定义(雷达图用)';

CREATE TABLE IF NOT EXISTS `cross_report` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `quiz_id`       VARCHAR(64)  NOT NULL,
  `type_key`      VARCHAR(64)  NOT NULL COMMENT '趣味类型; 维度题时为维度key',
  `dimension_key` VARCHAR(64)  DEFAULT NULL COMMENT '维度题维度; 趣味题NULL',
  `level`         VARCHAR(32)  DEFAULT NULL COMMENT '平稳/波动/偏高/持续偏高; 对照表为NULL',
  `reading`       VARCHAR(512) NOT NULL,
  `suggestions`   JSON DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_cross` (`quiz_id`,`type_key`,`dimension_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='类型×维度交叉解读';

CREATE TABLE IF NOT EXISTS `type_pairing` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `quiz_id`    VARCHAR(64)  NOT NULL,
  `self_type`  VARCHAR(64)  NOT NULL,
  `partner_type` VARCHAR(64) NOT NULL,
  `reading`    VARCHAR(512) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_pair` (`quiz_id`,`self_type`,`partner_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='互测两两对照(6x6)';

CREATE TABLE IF NOT EXISTS `radar_diff_copy` (
  `id`        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `quiz_id`   VARCHAR(64)  NOT NULL,
  `scene`     VARCHAR(32)  NOT NULL COMMENT 'self_high|self_low|close|max_diff|min_diff',
  `copy_tpl`  VARCHAR(512) NOT NULL COMMENT '含 {dim} 占位',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='雷达图差异话术';

CREATE TABLE IF NOT EXISTS `badge` (
  `id`           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `badge_key`    VARCHAR(64)  NOT NULL,
  `name`         VARCHAR(64)  NOT NULL,
  `emoji`        VARCHAR(16)  DEFAULT NULL,
  `category`     VARCHAR(32)  DEFAULT NULL COMMENT '探索|社交|习惯|收集',
  `event_type`   VARCHAR(32)  NOT NULL COMMENT 'quiz_submit|pairing_done|journal_save|daily_checkin',
  `need_count`   INT UNSIGNED DEFAULT 1,
  `description`  VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_badge_key` (`badge_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='勋章定义';

-- -------------------------------------------------------------
-- 2. 测评主表
-- -------------------------------------------------------------
INSERT INTO `quiz` (`quiz_id`,`name`,`kind`,`intro`,`type_count`,`question_count`,`price`) VALUES
('exam_constitution','考前体质图鉴','type_match','3分钟测出你的备考体质，看看你和谁最搭',6,7,0.00),
('workplace_animal','职场内耗动物图鉴','type_match','你在职场是哪种动物？3分钟看清你的内耗模式',6,7,0.00),
('exam_state_dim','备考状态自评','dimension_sum','5维雷达，和好友一起看看你眼中的自己',5,15,0.00);

-- -------------------------------------------------------------
-- 3. 类型卡（考前体质图鉴 6）
-- -------------------------------------------------------------
INSERT INTO `quiz_type`
(`quiz_id`,`type_key`,`type_name`,`emoji`,`theme_color`,`tagline`,`description`,`common_shows`,`strengths`,`suggestions`,`cover_prompt`,`sort`) VALUES
('exam_constitution','steady_turtle','稳核龟','🐢','青绿','你的节奏，大多时候是稳的',
 '你习惯按自己的节奏推进，不容易被别人的进度带跑。考前你更像一台匀速运转的机器。',
 JSON_ARRAY('复习计划基本能执行到底','看到别人晒进度也不慌','考前一周作息不乱'),
 JSON_ARRAY('持久续航','抗压耐烦','节奏稳定'),
 JSON_ARRAY('保持现有节奏，考前一周不要突然加量','把每天的固定动作写下来，完成就打勾'),
 '扁平插画，一只戴眼镜的绿色小乌龟坐在书桌前，桌上摊开笔记本，青绿与米白双主色，柔和光影，无文字',1),
('exam_constitution','cram_rabbit','突击兔','🐰','橙红','最后三天是我的主场',
 '你前期可能慢热，但越临近考试越兴奋，短时间内爆发力惊人。',
 JSON_ARRAY('考前一周效率突然拉满','越是DDL越清醒','喜欢把最难的事留到最后'),
 JSON_ARRAY('爆发力强','越压越勇','临场状态好'),
 JSON_ARRAY('把冲刺安排在真正的关键节点，别每次都赌最后一夜','给冲刺设一个提前量，至少留半天缓冲'),
 '扁平插画，一只橙色兔子抱着一摞书飞奔，身后带速度线，橙红与米白双主色，动感，无文字',2),
('exam_constitution','cold_penguin','冷藏企鹅','🐧','冰蓝','表面淡定，内心早已波涛汹涌',
 '你不爱把紧张写在脸上，别人以为你很稳，其实你只是把情绪藏得深。',
 JSON_ARRAY('被问“紧张吗”总说还好','独自消化压力','睡不着也不想打扰别人'),
 JSON_ARRAY('情绪克制','不传染负面','外表镇定'),
 JSON_ARRAY('试着对一个信任的人说出“我有点紧张”','把焦虑写下来，比憋着更省力'),
 '扁平插画，一只蓝色小企鹅站在冰块上，头顶有一小片乌云，冰蓝与米白双主色，安静，无文字',3),
('exam_constitution','night_owl','夜猫头鹰','🦉','深紫','月亮不睡我不睡',
 '你的高效时段在夜里，白天的嘈杂反而让你静不下来，深夜才进入心流。',
 JSON_ARRAY('晚上10点后效率翻倍','白天容易被打断','作息随复习漂移'),
 JSON_ARRAY('夜间专注','自主节奏','深度思考'),
 JSON_ARRAY('把最难的科目安排在夜间黄金段','考前7天每天提前15分钟起床，逐步校准到考试时间'),
 '扁平插画，一只紫色猫头鹰在台灯下读书，窗外是月亮星星，深紫与暖黄双主色，静谧，无文字',4),
('exam_constitution','busy_bee','蜜蜂','🐝','明黄','把每一天的任务都采满',
 '你是计划达人，喜欢把大目标拆成每天的小任务，靠日拱一卒积累安全感。',
 JSON_ARRAY('有详细的复习清单','每天完成打勾才安心','讨厌计划被打乱'),
 JSON_ARRAY('勤奋细致','执行力强','计划感好'),
 JSON_ARRAY('给计划留20%弹性，应对突发','每周复盘一次，删掉没用的任务'),
 '扁平插画，一只黄色小蜜蜂在六边形任务格间飞行，身边有打勾清单，明黄与米白双主色，活泼，无文字',5),
('exam_constitution','goldfish','金鱼','🐠','浅青','学了忘，忘了学，但我还在游',
 '你心态放松，不太纠结记住没记住，忘得快也重启得快，反而少了很多内耗。',
 JSON_ARRAY('背了又忘但不太焦虑','相信考场上会想起来','容易进入“随缘”模式'),
 JSON_ARRAY('心态平和','恢复快','不内耗'),
 JSON_ARRAY('用间隔重复把关键点锚住，别只靠考场灵感','每天花3分钟回看昨天的核心点'),
 '扁平插画，一只浅青色金鱼绕着透明记忆泡泡游动，泡泡里有小知识点，浅青与米白双主色，轻盈，无文字',6);

-- -------------------------------------------------------------
-- 4. 类型卡（职场内耗动物图鉴 6）
-- -------------------------------------------------------------
INSERT INTO `quiz_type`
(`quiz_id`,`type_key`,`type_name`,`emoji`,`theme_color`,`tagline`,`description`,`common_shows`,`strengths`,`suggestions`,`cover_prompt`,`sort`) VALUES
('workplace_animal','push_lion','推进狮','🦁','琥珀','目标一锁定，全世界都要给我让路',
 '你是天生的推进者，目标清晰、决策快、敢担责，习惯拉着事情往前跑。',
 JSON_ARRAY('会议里第一个说“我来吧”','讨厌拖泥带水','结果比过程更重要'),
 JSON_ARRAY('目标导向','快速决策','主动担责'),
 JSON_ARRAY('每周留出半天零产出时间，防止燃尽','推进前多问一句“其他人跟得上吗”'),
 '扁平插画，一只琥珀色狮子站在项目看板前，爪子指向前进箭头，琥珀与米白双主色，果敢，无文字',1),
('workplace_animal','dam_beaver','筑坝海狸','🦫','湖蓝','先把堤坝筑好，洪水来了也不慌',
 '你重视流程和可靠性，习惯把规则与文档搭好，让别人踩着你的地基做事。',
 JSON_ARRAY('凡事先问流程是什么','文档写得比谁都全','别人赶进度时你在补护栏'),
 JSON_ARRAY('踏实可靠','流程意识','长期主义'),
 JSON_ARRAY('练习一次温和拒绝：这次我手头满了','把隐形贡献定期复盘，让价值被看见'),
 '扁平插画，一只蓝色海狸抱着木头在小溪上筑坝，坝后水面平静，湖蓝与米白双主色，稳健，无文字',2),
('workplace_animal','trail_fox','穿山狐','🦊','橘棕','路不通？换个地形再钻一次',
 '你灵活善变，擅长在资源有限时找缝隙、串资源，复杂局面里反而最活跃。',
 JSON_ARRAY('卡住了马上换方案','人脉和路子都很野','不太吃固定流程那一套'),
 JSON_ARRAY('灵活应变','资源整合','嗅觉敏锐'),
 JSON_ARRAY('给灵活设一条主线，别每次重开','把临时方案沉淀成可复用经验'),
 '扁平插画，一只橘棕色狐狸在山石缝隙间穿行，身后留一条弯曲小路，橘棕与米白双主色，机敏，无文字',3),
('workplace_animal','link_dolphin','连接海豚','🐬','海青','沟通一通，事情就顺了一半',
 '你是关系与氛围的调和者，擅长把人和人连起来，让协作少些摩擦。',
 JSON_ARRAY('跨部门点名找你协调','别人吵起来你先递台阶','团队气氛靠你暖场'),
 JSON_ARRAY('共情沟通','氛围调和','关系网络好'),
 JSON_ARRAY('顺关系之外，也把真实立场说清楚','别把调和变成替别人扛情绪'),
 '扁平插画，一只海青色海豚在几个人形剪影间跃起连线，海青与米白双主色，友好，无文字',4),
('workplace_animal','calm_koala','稳态考拉','🐨','灰绿','不争不抢，但托住了团队的下限',
 '你情绪稳定、低耗运转，不抢风头却默默把该托的事托住，是团队的压舱石。',
 JSON_ARRAY('绩效季不太会自我推销','出问题时你还在岗','很少把情绪带到工作里'),
 JSON_ARRAY('情绪稳定','低耗运转','默默托底'),
 JSON_ARRAY('每月整理一份隐形贡献清单给自己看','关键节点主动表达一次需求'),
 '扁平插画，一只灰绿色考拉抱着树干安静坐着，脚下是稳固的地面，灰绿与米白双主色，平和，无文字',5),
('workplace_animal','insight_owl','洞察猫头鹰','🦉','靛蓝','先看得清楚，再决定要不要出手',
 '你擅长深度分析和风险预判，习惯先看清全貌再行动，是团队里的冷静大脑。',
 JSON_ARRAY('会上常提出“这里有个风险”','结论前要有数据或逻辑','不爱表态但一针见血'),
 JSON_ARRAY('深度分析','风险预判','独立判断'),
 JSON_ARRAY('把洞察落成一次小行动，别停在“想清楚了”','提前给结论，别等别人来问'),
 '扁平插画，一只靛蓝色猫头鹰站在放大镜旁俯瞰棋盘，靛蓝与米白双主色，冷静，无文字',6);

-- -------------------------------------------------------------
-- 5. 题目
-- 5.1 考前体质图鉴（6单选计分 + 1多选不计分）
-- -------------------------------------------------------------
INSERT INTO `quiz_question` (`quiz_id`,`qno`,`stem`,`qtype`,`scored`,`options`) VALUES
('exam_constitution',1,'考前一周，你的状态更像——','single',1,
 JSON_ARRAY(JSON_OBJECT('label','按原计划稳步推进','value','steady_turtle'),
             JSON_OBJECT('label','前几天慢热，最后几天突然加速','value','cram_rabbit'),
             JSON_OBJECT('label','表面平静，心里在盘算','value','cold_penguin'),
             JSON_OBJECT('label','白天没状态，夜里才进入状态','value','night_owl'))),
('exam_constitution',2,'你的复习推进方式通常是——','single',1,
 JSON_ARRAY(JSON_OBJECT('label','每天固定任务，打勾推进','value','busy_bee'),
             JSON_OBJECT('label','等状态来了集中猛攻','value','cram_rabbit'),
             JSON_OBJECT('label','按自己的节奏，不被别人带跑','value','steady_turtle'),
             JSON_OBJECT('label','深夜效率最高，白天先歇着','value','night_owl'))),
('exam_constitution',3,'压力上来时，你的第一反应是——','single',1,
 JSON_ARRAY(JSON_OBJECT('label','照常该干嘛干嘛','value','steady_turtle'),
             JSON_OBJECT('label','更兴奋，反而想马上开干','value','cram_rabbit'),
             JSON_OBJECT('label','自己消化，不太说出来','value','cold_penguin'),
             JSON_OBJECT('label','用清单把焦虑拆成小任务','value','busy_bee'))),
('exam_constitution',4,'对“模拟考分数”，你更接近——','single',1,
 JSON_ARRAY(JSON_OBJECT('label','看趋势，不太纠结单次','value','steady_turtle'),
             JSON_OBJECT('label','刺激斗志，越考越想赢','value','cram_rabbit'),
             JSON_OBJECT('label','嘴上不在意，心里记得很清楚','value','cold_penguin'),
             JSON_OBJECT('label','看完就去补对应的知识点','value','busy_bee'))),
('exam_constitution',5,'考前夜，你大概率会——','single',1,
 JSON_ARRAY(JSON_OBJECT('label','按时睡，不打破作息','value','steady_turtle'),
             JSON_OBJECT('label','再熬一会儿，多刷一套','value','cram_rabbit'),
             JSON_OBJECT('label','躺着复盘，表面很平静','value','cold_penguin'),
             JSON_OBJECT('label','进入深夜心流，越学越清醒','value','night_owl'))),
('exam_constitution',6,'考场上你的典型画风是——','single',1,
 JSON_ARRAY(JSON_OBJECT('label','先易后难，稳稳答完','value','steady_turtle'),
             JSON_OBJECT('label','开局就冲，状态来了挡不住','value','cram_rabbit'),
             JSON_OBJECT('label','外表淡定，手心在出汗','value','cold_penguin'),
             JSON_OBJECT('label','记得的写满，忘了的跳过不纠结','value','goldfish'))),
('exam_constitution',7,'哪些描述符合你？（可多选，仅用于生成你的专属文案，不计入计分）','multi',0,
 JSON_ARRAY(JSON_OBJECT('label','背了容易忘，但不太焦虑','value','goldfish'),
             JSON_OBJECT('label','计划被打乱会有点烦','value','busy_bee'),
             JSON_OBJECT('label','白天学不进去，晚上才清醒','value','night_owl'),
             JSON_OBJECT('label','紧张的时候不想让别人看出来','value','cold_penguin')));

-- 5.2 职场内耗动物图鉴（6单选计分 + 1多选不计分）
INSERT INTO `quiz_question` (`quiz_id`,`qno`,`stem`,`qtype`,`scored`,`options`) VALUES
('workplace_animal',1,'周一早会，你的默认状态是——','single',1,
 JSON_ARRAY(JSON_OBJECT('label','“这周目标是什么，我来认领”','value','push_lion'),
             JSON_OBJECT('label','“流程排期先对齐一下”','value','dam_beaver'),
             JSON_OBJECT('label','“情况有变，我看看怎么绕”','value','trail_fox'),
             JSON_OBJECT('label','“先把大家状态拢一下”','value','link_dolphin'))),
('workplace_animal',2,'接手一个协作任务，你会先——','single',1,
 JSON_ARRAY(JSON_OBJECT('label','定目标、拉人、直接开干','value','push_lion'),
             JSON_OBJECT('label','把分工和节点写清楚','value','dam_beaver'),
             JSON_OBJECT('label','找资源和关键人摸底','value','trail_fox'),
             JSON_OBJECT('label','开个短会对齐预期','value','link_dolphin'))),
('workplace_animal',3,'遇到跨部门冲突，你倾向于——','single',1,
 JSON_ARRAY(JSON_OBJECT('label','正面推，尽快拍板','value','push_lion'),
             JSON_OBJECT('label','回到规则和流程上談','value','dam_beaver'),
             JSON_OBJECT('label','另找一条能走通的路','value','trail_fox'),
             JSON_OBJECT('label','先分别聊，再撮合','value','link_dolphin'))),
('workplace_animal',4,'对“临时插进来的新需求”，你的反应是——','single',1,
 JSON_ARRAY(JSON_OBJECT('label','能带来结果就接，马上排','value','push_lion'),
             JSON_OBJECT('label','先评估会不会挤掉主线','value','dam_beaver'),
             JSON_OBJECT('label','灵活塞进空档，见招拆招','value','trail_fox'),
             JSON_OBJECT('label','稳定输出，不轻易打乱节奏','value','calm_koala'))),
('workplace_animal',5,'你最在意的职场标签是——','single',1,
 JSON_ARRAY(JSON_OBJECT('label','“这人能扛事”','value','push_lion'),
             JSON_OBJECT('label','“交给他很放心”','value','dam_beaver'),
             JSON_OBJECT('label','“他有办法”','value','trail_fox'),
             JSON_OBJECT('label','“他说的话让人安心”','value','calm_koala'))),
('workplace_animal',6,'下班后的恢复方式是——','single',1,
 JSON_ARRAY(JSON_OBJECT('label','复盘今天推进了什么','value','push_lion'),
             JSON_OBJECT('label','把明天的清单先列好','value','dam_beaver'),
             JSON_OBJECT('label','脑子还在转，想下一步怎么走','value','trail_fox'),
             JSON_OBJECT('label','彻底放空，不想工作','value','calm_koala'))),
('workplace_animal',7,'你的职场小习惯有哪些？（可多选，仅用于生成专属文案，不计分）','multi',0,
 JSON_ARRAY(JSON_OBJECT('label','不争不抢，但事情都托得住','value','calm_koala'),
             JSON_OBJECT('label','开会前会先想清楚风险点','value','insight_owl'),
             JSON_OBJECT('label','同事有情绪会先找我','value','link_dolphin'),
             JSON_OBJECT('label','总能在资源不够时挤出办法','value','trail_fox')));

-- 5.3 维度题库：备考状态自评（5维×3题=15题，1~5分制）
INSERT INTO `quiz_question` (`quiz_id`,`qno`,`dimension_key`,`stem`,`qtype`,`reverse`,`scored`,`options`) VALUES
('exam_state_dim',1,'emotion_tension','最近一周，想到考试我会心慌或坐立不安。','single',0,1,
 JSON_ARRAY(JSON_OBJECT('label','从不','value',1),JSON_OBJECT('label','很少','value',2),JSON_OBJECT('label','有时','value',3),JSON_OBJECT('label','经常','value',4),JSON_OBJECT('label','总是','value',5))),
('exam_state_dim',2,'emotion_tension','最近一周，我容易因为小事烦躁。','single',0,1,
 JSON_ARRAY(JSON_OBJECT('label','从不','value',1),JSON_OBJECT('label','很少','value',2),JSON_OBJECT('label','有时','value',3),JSON_OBJECT('label','经常','value',4),JSON_OBJECT('label','总是','value',5))),
('exam_state_dim',3,'emotion_tension','最近一周，整体情绪比较平稳。','single',1,1,
 JSON_ARRAY(JSON_OBJECT('label','从不','value',1),JSON_OBJECT('label','很少','value',2),JSON_OBJECT('label','有时','value',3),JSON_OBJECT('label','经常','value',4),JSON_OBJECT('label','总是','value',5))),
('exam_state_dim',4,'body_reaction','最近一周，想到考试会手心出汗或心跳加快。','single',0,1,
 JSON_ARRAY(JSON_OBJECT('label','从不','value',1),JSON_OBJECT('label','很少','value',2),JSON_OBJECT('label','有时','value',3),JSON_OBJECT('label','经常','value',4),JSON_OBJECT('label','总是','value',5))),
('exam_state_dim',5,'body_reaction','最近一周，胃口有明显变化。','single',0,1,
 JSON_ARRAY(JSON_OBJECT('label','从不','value',1),JSON_OBJECT('label','很少','value',2),JSON_OBJECT('label','有时','value',3),JSON_OBJECT('label','经常','value',4),JSON_OBJECT('label','总是','value',5))),
('exam_state_dim',6,'body_reaction','最近一周，身体状态比较放松。','single',1,1,
 JSON_ARRAY(JSON_OBJECT('label','从不','value',1),JSON_OBJECT('label','很少','value',2),JSON_OBJECT('label','有时','value',3),JSON_OBJECT('label','经常','value',4),JSON_OBJECT('label','总是','value',5))),
('exam_state_dim',7,'attention','最近一周，看书容易走神或反复读同一段。','single',0,1,
 JSON_ARRAY(JSON_OBJECT('label','从不','value',1),JSON_OBJECT('label','很少','value',2),JSON_OBJECT('label','有时','value',3),JSON_OBJECT('label','经常','value',4),JSON_OBJECT('label','总是','value',5))),
('exam_state_dim',8,'attention','最近一周，我能专注复习40分钟以上。','single',1,1,
 JSON_ARRAY(JSON_OBJECT('label','从不','value',1),JSON_OBJECT('label','很少','value',2),JSON_OBJECT('label','有时','value',3),JSON_OBJECT('label','经常','value',4),JSON_OBJECT('label','总是','value',5))),
('exam_state_dim',9,'attention','最近一周，复习时思路清晰、记得住。','single',1,1,
 JSON_ARRAY(JSON_OBJECT('label','从不','value',1),JSON_OBJECT('label','很少','value',2),JSON_OBJECT('label','有时','value',3),JSON_OBJECT('label','经常','value',4),JSON_OBJECT('label','总是','value',5))),
('exam_state_dim',10,'sleep_quality','最近一周，躺下后超过30分钟才能睡着。','single',0,1,
 JSON_ARRAY(JSON_OBJECT('label','从不','value',1),JSON_OBJECT('label','很少','value',2),JSON_OBJECT('label','有时','value',3),JSON_OBJECT('label','经常','value',4),JSON_OBJECT('label','总是','value',5))),
('exam_state_dim',11,'sleep_quality','最近一周，早上醒得早且难再入睡。','single',0,1,
 JSON_ARRAY(JSON_OBJECT('label','从不','value',1),JSON_OBJECT('label','很少','value',2),JSON_OBJECT('label','有时','value',3),JSON_OBJECT('label','经常','value',4),JSON_OBJECT('label','总是','value',5))),
('exam_state_dim',12,'sleep_quality','最近一周，睡醒后精力恢复得不错。','single',1,1,
 JSON_ARRAY(JSON_OBJECT('label','从不','value',1),JSON_OBJECT('label','很少','value',2),JSON_OBJECT('label','有时','value',3),JSON_OBJECT('label','经常','value',4),JSON_OBJECT('label','总是','value',5))),
('exam_state_dim',13,'coping_confidence','最近一周，我觉得自己能应对这次考试。','single',1,1,
 JSON_ARRAY(JSON_OBJECT('label','从不','value',1),JSON_OBJECT('label','很少','value',2),JSON_OBJECT('label','有时','value',3),JSON_OBJECT('label','经常','value',4),JSON_OBJECT('label','总是','value',5))),
('exam_state_dim',14,'coping_confidence','最近一周，遇到难题我愿意再试一次。','single',1,1,
 JSON_ARRAY(JSON_OBJECT('label','从不','value',1),JSON_OBJECT('label','很少','value',2),JSON_OBJECT('label','有时','value',3),JSON_OBJECT('label','经常','value',4),JSON_OBJECT('label','总是','value',5))),
('exam_state_dim',15,'coping_confidence','最近一周，我常觉得“我不行”。','single',0,1,
 JSON_ARRAY(JSON_OBJECT('label','从不','value',1),JSON_OBJECT('label','很少','value',2),JSON_OBJECT('label','有时','value',3),JSON_OBJECT('label','经常','value',4),JSON_OBJECT('label','总是','value',5)));

-- -------------------------------------------------------------
-- 6. 维度定义
-- -------------------------------------------------------------
INSERT INTO `dimension` (`quiz_id`,`dimension_key`,`dimension_name`,`desc_text`) VALUES
('exam_state_dim','emotion_tension','情绪紧张','面对考试时的心慌、烦躁程度'),
('exam_state_dim','body_reaction','躯体反应','手心出汗、心跳、胃口等身体信号'),
('exam_state_dim','attention','注意力','复习时的专注度与记忆效率'),
('exam_state_dim','sleep_quality','睡眠','入睡、早醒与精力恢复'),
('exam_state_dim','coping_confidence','应对信心','对自身应对考试能力的评估');

-- -------------------------------------------------------------
-- 7. 类型×维度交叉解读（示例：考前体质×情绪紧张；其余组合同结构补齐）
-- -------------------------------------------------------------
INSERT INTO `cross_report` (`quiz_id`,`type_key`,`dimension_key`,`level`,`reading`,`suggestions`) VALUES
('exam_constitution','steady_turtle','emotion_tension','平稳','你的情绪像龟壳一样稳，不容易被外界干扰，这是长期备考的优势。',JSON_ARRAY('保持现有节奏，考前一周不要突然加量','把每天的固定动作写下来，完成就打勾')),
('exam_constitution','cram_rabbit','attention','偏高','你的爆发力强但续航偏弱，注意力容易在冲刺后断崖式下降。',JSON_ARRAY('把单次学习切成25分钟冲刺+5分钟彻底放空，每天最多4轮','给冲刺设提前量')),
('exam_constitution','night_owl','sleep_quality','持续偏高','你的生物钟和考试时间存在时差，这是熬夜型选手最大的隐藏短板。',JSON_ARRAY('考前7天每天提前15分钟起床，逐步校准到考试时间','深夜黄金段只放最难的科目')),
('workplace_animal','push_lion','burnout','偏高','你习惯了冲锋，但持续高强度会让你进入燃尽模式，效率反而骤降。',JSON_ARRAY('每周强制留出半天零产出时间','推进前多问一句队友跟不跟得上')),
('workplace_animal','dam_beaver','boundary','持续偏高','你把别人的需求优先级排在自己前面，长期下去边界会被侵蚀殆尽。',JSON_ARRAY('每天练习一次温和拒绝','把隐形贡献定期复盘')),
('workplace_animal','calm_koala','worth','波动','你不争不抢，但容易在绩效季产生“我好像没什么存在感”的怀疑。',JSON_ARRAY('每月整理一份隐形贡献清单','关键节点主动表达一次需求'));

-- -------------------------------------------------------------
-- 8. 雷达图差异话术（{dim} 由前端替换为维度名）
-- -------------------------------------------------------------
INSERT INTO `radar_diff_copy` (`quiz_id`,`scene`,`copy_tpl`) VALUES
('exam_state_dim','self_high','在{dim}上，你比朋友看到的自己更高——也许你已经在悄悄努力，只是没说出口。'),
('exam_state_dim','self_low','在{dim}上，朋友眼里的你比你自己认为的更强——你对自己有点苛刻了。'),
('exam_state_dim','close','在{dim}上，你和朋友看法很接近，这一面你们彼此很懂。'),
('exam_state_dim','max_diff','你们差异最大的地方是{dim}，这往往是最值得聊开的一块。'),
('exam_state_dim','min_diff','你们最一致的地方是{dim}，这是你们默契的底座。');

-- -------------------------------------------------------------
-- 9. 互测两两对照（6×6=36 × 2套 = 72 条）
-- -------------------------------------------------------------
INSERT INTO `type_pairing` (`quiz_id`,`self_type`,`partner_type`,`reading`) VALUES
-- 考前体质图鉴 6×6
('exam_constitution','steady_turtle','steady_turtle','两个稳的人在一起，节奏会自动对齐——你们是彼此最省心的备考搭子。'),
('exam_constitution','steady_turtle','cram_rabbit','你的稳，刚好能帮 TA 把冲刺的力气铺满全程，别让 TA 一个人扛最后几天。'),
('exam_constitution','steady_turtle','cold_penguin','你稳得住节奏，TA 藏得住情绪——你负责推进，记得偶尔问一句 TA 累不累。'),
('exam_constitution','steady_turtle','night_owl','你的早睡早起，能给 TA 的深夜场兜住白天的底，昼夜搭起来最完整。'),
('exam_constitution','steady_turtle','busy_bee','你们都爱计划，一个打勾一个采蜜，进度条会跑得又稳又满。'),
('exam_constitution','steady_turtle','goldfish','TA 帮你记住节奏，你帮 TA 放下对结果的执念，是一对互补的好组合。'),
('exam_constitution','cram_rabbit','steady_turtle','TA 的稳能接住你的爆发，把最后几天的冲刺铺成全程不垮的节奏。'),
('exam_constitution','cram_rabbit','cram_rabbit','两只兔子同场，冲刺很爽但要互相提醒：别把赌注都压在最后一夜。'),
('exam_constitution','cram_rabbit','cold_penguin','你的外放配上 TA 的克制，冲锋时有人往前，也有人在旁稳住气。'),
('exam_constitution','cram_rabbit','night_owl','你们都是夜型选手，深夜效率拉满，但要一起守住考前那次早睡。'),
('exam_constitution','cram_rabbit','busy_bee','TA 的日拱一卒正好补上你前期慢热的空档，前稳后冲刚刚好。'),
('exam_constitution','cram_rabbit','goldfish','你冲在前面，TA 不纠结结果，两人搭着反而少了很多内耗。'),
('exam_constitution','cold_penguin','steady_turtle','你藏得住，TA 稳得住——让 TA 帮你把节奏定下来，你也能松一口气。'),
('exam_constitution','cold_penguin','cram_rabbit','TA 的爆发力带动气氛，你的镇定兜住底线，一动一静都稀缺。'),
('exam_constitution','cold_penguin','cold_penguin','两个都把情绪往里收的人，记得多给对方一个信号：我也有点紧张。'),
('exam_constitution','cold_penguin','night_owl','你 Surface 平静，TA 夜深清醒，彼此都别硬撑，说出来就是减负。'),
('exam_constitution','cold_penguin','busy_bee','TA 的清单能替你把焦虑变成可执行的下一步，跟着打勾就不慌。'),
('exam_constitution','cold_penguin','goldfish','TA 的健忘和你紧绷正好对冲，多学学 TA 的“忘了也没事”。'),
('exam_constitution','night_owl','steady_turtle','TA 替你守白天，你在深夜发力，昼夜接力谁都不浪费。'),
('exam_constitution','night_owl','cram_rabbit','同为夜战伙伴，一起把最难的题放进黄金时段，再一起校准作息。'),
('exam_constitution','night_owl','cold_penguin','你清醒在深夜，TA 平静在白天，你们各占一段时间，别互相打扰就好。'),
('exam_constitution','night_owl','night_owl','两只夜猫子并肩，效率没话说，但要约定好考前一起提前收工。'),
('exam_constitution','night_owl','busy_bee','你的深夜爆发配上 TA 的日间打勾，是全天候最省力的一组。'),
('exam_constitution','night_owl','goldfish','TA 的松弛能拉住你熬夜的紧，你也帮 TA 把该记的锚在深夜钉牢。'),
('exam_constitution','busy_bee','steady_turtle','你们都是计划派，一个稳一个勤，进度条会跑得又稳又整齐。'),
('exam_constitution','busy_bee','cram_rabbit','你的日拱一卒补上 TA 前期慢热，前期靠你、后期靠 TA。'),
('exam_constitution','busy_bee','cold_penguin','你的清单能把 TA 藏起来的焦虑变成一步一动，跟着做就不慌。'),
('exam_constitution','busy_bee','night_owl','你白天打勾、TA 深夜爆发，全天候接力，最省心的一对。'),
('exam_constitution','busy_bee','busy_bee','两个蜜蜂同框，计划感爆表，记得留 20% 弹性给自己喘气。'),
('exam_constitution','busy_bee','goldfish','你帮 TA 把断点接上，TA 让你别被计划绑太紧，互补得刚好。'),
('exam_constitution','goldfish','steady_turtle','TA 帮你记住节奏，你帮 TA 放松对结果的执念，是一对好搭子。'),
('exam_constitution','goldfish','cram_rabbit','你不纠结、TA 冲在前，两人搭着内耗最少，记得偶尔回看一遍。'),
('exam_constitution','goldfish','cold_penguin','你的“忘了也没事”正好替 TA 松绑，多带 TA 游两圈。'),
('exam_constitution','goldfish','night_owl','你的松弛拉住 TA 的熬夜，TA 帮你在深夜把知识点钉牢。'),
('exam_constitution','goldfish','busy_bee','TA 帮你接住断点，你让 TA 别被清单绑死，配合很舒服。'),
('exam_constitution','goldfish','goldfish','两条金鱼一起游，谁都别催谁，笑着把这一程游完就很好。'),
-- 职场内耗动物图鉴 6×6
('workplace_animal','push_lion','push_lion','两头狮子同场，推进力拉满，记得别一起碾过别人的节奏。'),
('workplace_animal','push_lion','dam_beaver','你定方向，TA 筑堤坝，冲锋和落地刚好闭环。'),
('workplace_animal','push_lion','trail_fox','你负责正面突破，TA 负责找缝隙，硬仗软仗都能打。'),
('workplace_animal','push_lion','link_dolphin','你拍板够快，TA 把人聚齐，方向和人心两头都有着落。'),
('workplace_animal','push_lion','calm_koala','你拉高上限，TA 守住下限，团队最稳的配置之一。'),
('workplace_animal','push_lion','insight_owl','TA 帮你把关风险，你帮 TA 把想法推成结果，很互补。'),
('workplace_animal','dam_beaver','push_lion','TA 冲锋你筑坝，方向定了就交给你的流程去落地。'),
('workplace_animal','dam_beaver','dam_beaver','两个海狸同框，交付少纰漏，记得把功劳也让别人看见。'),
('workplace_animal','dam_beaver','trail_fox','TA 带来新路，你负责把路修成能长期走的道。'),
('workplace_animal','dam_beaver','link_dolphin','你搭流程，TA 顺关系，事情和人一起被安排得明明白白。'),
('workplace_animal','dam_beaver','calm_koala','你们都稳，长期项目里最让人放心，也别忘了给自己加点变化。'),
('workplace_animal','dam_beaver','insight_owl','TA 提前看到风险，你把它筑进流程里，防患于未然。'),
('workplace_animal','trail_fox','push_lion','TA 正面推，你侧面钻，条件不明时你们最会找出路。'),
('workplace_animal','trail_fox','dam_beaver','你的灵活开路配上 TA 的稳定托底，进退都稳。'),
('workplace_animal','trail_fox','trail_fox','两只狐狸配合，点子多、路子野，记得留一条主线别跑散。'),
('workplace_animal','trail_fox','link_dolphin','你找资源，TA 拉关系，协作难题到你们这儿就顺了。'),
('workplace_animal','trail_fox','calm_koala','你负责变，TA 负责守，新路有人走、老底有人托。'),
('workplace_animal','trail_fox','insight_owl','你嗅觉灵、TA 看得深，一个找机会一个判风险，很搭。'),
('workplace_animal','link_dolphin','push_lion','你把人聚起来，TA 把事推下去，配合起来很省力。'),
('workplace_animal','link_dolphin','dam_beaver','你顺关系，TA 搭流程，人和事都被你俩安排妥当。'),
('workplace_animal','link_dolphin','trail_fox','你拉人，TA 找路，复杂协作到你们手里就通了。'),
('workplace_animal','link_dolphin','link_dolphin','两只海豚同框，气氛永远不冷，记得也把真实想法说清楚。'),
('workplace_animal','link_dolphin','calm_koala','你暖场，TA 托底，团队既有温度也有底线。'),
('workplace_animal','link_dolphin','insight_owl','你把人聚起来，TA 把事想清楚，一个管人一个管脑。'),
('workplace_animal','calm_koala','push_lion','你守住下限，TA 拉高上限，团队两头都有着落。'),
('workplace_animal','calm_koala','dam_beaver','你们都稳，长期项目里最可靠，也记得主动亮一亮成果。'),
('workplace_animal','calm_koala','trail_fox','你托住老底，TA 闯出新路，稳中有进的一对。'),
('workplace_animal','calm_koala','link_dolphin','TA 暖场你托底，团队少了情绪内耗，多了踏实感。'),
('workplace_animal','calm_koala','calm_koala','两只考拉同框，情绪都很稳，变化来了记得一起先动一小步。'),
('workplace_animal','calm_koala','insight_owl','你守得住，TA 看得清，长期判断加上稳定执行最耐用。'),
('workplace_animal','insight_owl','push_lion','你帮 TA 把关风险，TA 帮你把想法推成结果，配合很互补。'),
('workplace_animal','insight_owl','dam_beaver','你提前看到风险，TA 把它筑进流程，防患做得漂亮。'),
('workplace_animal','insight_owl','trail_fox','你判风险，TA 找机会，一个冷静一个灵活，正好互补。'),
('workplace_animal','insight_owl','link_dolphin','TA 把人聚起来，你把事想清楚，一个管人一个管脑。'),
('workplace_animal','insight_owl','calm_koala','你看得清，TA 守得住，稳定执行配上深度判断最耐用。'),
('workplace_animal','insight_owl','insight_owl','两只猫头鹰同框，看得很透，记得把结论也落成一次小行动。');

-- -------------------------------------------------------------
-- 10. 勋章
-- -------------------------------------------------------------
INSERT INTO `badge` (`badge_key`,`name`,`emoji`,`category`,`event_type`,`need_count`,`description`) VALUES
('first_quiz','初识自己','🌱','探索','quiz_submit',1,'迈出了解自己的第一步'),
('quiz_master','测测达人','🔍','探索','quiz_submit',5,'好奇心是你的超能力'),
('pair_friend','互测好友','🤝','社交','pairing_done',1,'你和朋友更懂彼此了'),
('perspective_swap','换位思考','🔄','社交','pairing_done',1,'试着站到对方角度看世界'),
('journal_keeper','情绪记录者','📔','习惯','journal_save',7,'你把日子过成了诗'),
('streak_7','坚持打卡','⚡','习惯','daily_checkin',7,'七天，是一个好习惯的开始'),
('constitution_collector','体质收集家','🐢','收集','quiz_submit',6,'六种备考体质都见过你了'),
('animal_collector','动物图鉴师','🦁','收集','quiz_submit',6,'职场动物园被你逛遍了');

SET FOREIGN_KEY_CHECKS = 1;

-- =============================================================
-- 备注（方言适配）：
-- 1) PostgreSQL：AUTO_INCREMENT->SERIAL/IDENTITY；JSON->JSONB；
--    CREATE TABLE IF NOT EXISTS 支持；反引号改双引号；JSON_ARRAY->jsonb_build_array。
-- 2) SQL Server：AUTO_INCREMENT->IDENTITY(1,1)；JSON->NVARCHAR(MAX)+CHECK(ISJSON)；
--    字符串前加 N''；JSON_ARRAY 用 FOR JSON 或存文本。
-- 3) 若已存在旧库，先备份；type key 变更后需同步刷新下游缓存/前端字典。
-- =============================================================
