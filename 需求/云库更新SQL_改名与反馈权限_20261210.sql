-- 拾光心理 · 云库一次性更新（2026-12-10）
-- 用途：① 四位演示咨询师改名  ② 已存在的「运营专员」角色补充反馈菜单/权限
-- 说明：
--   1. 新权限点（menu:feedback / feedback:view / feedback:manage）、菜单（admin:feedback）
--      与接口资源（feedback:list / feedback:status）由后端启动时 applyPresets 自动幂等同步，
--      无需在此手工 INSERT；但服务必须重启一次。
--   2. 反馈表 biz_user_feedback 由迁移 1795860000006-UserFeedback 创建，
--      云库需先执行 `node dist/database/... migration:run`（或项目约定命令）。
--   3. 以下 UPDATE 精确按 ID 限定，执行前可先 SELECT 核对。

-- ---------------- ① 咨询师改名 ----------------
UPDATE biz_counselor SET real_name = '阳老师' WHERE counselor_id = 'c_diting';
UPDATE biz_counselor SET real_name = '陈老师' WHERE counselor_id = 'c_meixing';
UPDATE biz_counselor SET real_name = '何老师' WHERE counselor_id = 'c_anxin';
UPDATE biz_counselor SET real_name = '谭老师' WHERE counselor_id = 'c_demo';
UPDATE sys_user SET nickname = '谭老师' WHERE user_id = 'u_i2oov911pl6srp8j';

-- ---------------- ② 运营专员角色补充反馈权限 ----------------
INSERT IGNORE INTO sys_role_permission (role_code, perm_code)
SELECT 'operator', perm_code FROM sys_permission
WHERE perm_code IN ('menu:feedback', 'feedback:view', 'feedback:manage');

-- ---------------- 核对 ----------------
SELECT counselor_id, real_name FROM biz_counselor
WHERE counselor_id IN ('c_diting','c_meixing','c_anxin','c_demo');
SELECT role_code, perm_code FROM sys_role_permission
WHERE role_code = 'operator' AND perm_code LIKE '%feedback%';
