const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, 'data.db');
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function runSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      description TEXT,
      permissions TEXT NOT NULL DEFAULT '[]',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      real_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      role_id INTEGER REFERENCES roles(id),
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK(status IN ('pending','active','disabled')),
      avatar TEXT,
      last_login DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT,
      summary TEXT,
      cover TEXT,
      category TEXT NOT NULL DEFAULT '协会动态',
      author_id INTEGER REFERENCES users(id),
      status TEXT NOT NULL DEFAULT 'draft'
        CHECK(status IN ('draft','pending','published','rejected','offline')),
      reject_reason TEXT,
      published_at DATETIME,
      view_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      file_type TEXT NOT NULL CHECK(file_type IN ('image','video','document')),
      mime_type TEXT,
      size INTEGER,
      url TEXT NOT NULL,
      folder TEXT DEFAULT '未分类',
      uploader_id INTEGER REFERENCES users(id),
      status TEXT DEFAULT 'active' CHECK(status IN ('active','deleted')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS approvals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK(type IN ('register','permission','content','other')),
      title TEXT NOT NULL,
      description TEXT,
      applicant_id INTEGER REFERENCES users(id),
      approver_id INTEGER REFERENCES users(id),
      target_id INTEGER,
      target_type TEXT,
      extra_data TEXT DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK(status IN ('pending','approved','rejected')),
      reject_reason TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      username TEXT,
      action TEXT NOT NULL,
      module TEXT NOT NULL,
      target TEXT,
      detail TEXT,
      ip TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      label TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS popups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      image_url TEXT,
      link_url TEXT,
      frequency TEXT DEFAULT 'daily' CHECK(frequency IN ('always','daily','once')),
      start_date DATE,
      end_date DATE,
      is_active INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS backups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      size INTEGER,
      status TEXT DEFAULT 'success' CHECK(status IN ('success','failed')),
      note TEXT,
      created_by INTEGER REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

function seed() {
  const roleCount = db.prepare('SELECT COUNT(*) AS count FROM roles').get().count;
  if (roleCount > 0) return;

  const insertRole = db.prepare('INSERT INTO roles (name, label, description, permissions) VALUES (?, ?, ?, ?)');
  insertRole.run('super_admin', '超级管理员', '拥有系统全部管理权限', JSON.stringify(['*']));
  insertRole.run('admin', '协会管理员', '负责协会日常管理、审批与系统配置', JSON.stringify([
    'articles:view', 'articles:create', 'articles:edit', 'articles:delete', 'articles:review',
    'media:upload', 'media:delete', 'users:view', 'users:create', 'users:edit', 'users:disable',
    'approvals:create', 'approvals:review', 'settings:view', 'settings:update', 'backups:trigger'
  ]));
  insertRole.run('editor', '内容编辑', '负责文章与媒体内容维护', JSON.stringify([
    'articles:view', 'articles:create', 'articles:edit', 'media:upload', 'approvals:create'
  ]));
  insertRole.run('member', '访客会员', '可登录查看与发起基础申请', JSON.stringify(['approvals:create']));

  const roles = Object.fromEntries(db.prepare('SELECT id, name FROM roles').all().map((role) => [role.name, role.id]));
  const insertUser = db.prepare(`
    INSERT INTO users (username, password, real_name, email, phone, role_id, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertUser.run('admin', bcrypt.hashSync('Admin@123456', 10), '系统管理员', 'admin@qddjxh.org', '13800000001', roles.super_admin, 'active');
  insertUser.run('editor1', bcrypt.hashSync('Editor@123', 10), '张文宣', 'editor1@qddjxh.org', '13800000002', roles.editor, 'active');
  insertUser.run('pending1', bcrypt.hashSync('Test@123', 10), '李信众', 'pending1@qddjxh.org', '13800000003', roles.member, 'pending');

  const users = Object.fromEntries(db.prepare('SELECT id, username FROM users').all().map((user) => [user.username, user.id]));
  const insertApproval = db.prepare(`
    INSERT INTO approvals (type, title, description, applicant_id, target_id, target_type, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertApproval.run('register', '李信众提交的注册申请', '新用户 pending1 申请加入后台会员体系，请管理员审核。', users.pending1, users.pending1, 'user', 'pending');
  insertApproval.run('permission', '张文宣提交的权限申请', '申请开通活动发布权限', users.editor1, users.editor1, 'user', 'pending');

  const insertArticle = db.prepare(`
    INSERT INTO articles (title, content, summary, category, author_id, status, published_at, view_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertArticle.run('青岛市道教协会召开2024年度工作总结会议', '会议全面总结了协会年度重点工作，并对下一阶段服务社会、文化传承、安全管理等事项进行了部署。', '协会召开年度工作总结会议。', '协会动态', users.editor1, 'published', '2024-12-20 09:00:00', 328);
  insertArticle.run('崂山太清宫举行冬至祈福法会', '冬至日，崂山太清宫依照传统科仪举行祈福法会，祈愿国泰民安、风调雨顺。', '崂山太清宫举行冬至祈福法会。', '宗教活动', users.editor1, 'published', '2024-12-21 10:30:00', 286);
  insertArticle.run('道教养生文化讲座在青岛市图书馆成功举办', '讲座围绕道教养生文化的历史渊源、当代表达与日常实践展开，受到市民欢迎。', '道教养生文化讲座成功举办。', '文化交流', users.editor1, 'pending', null, 72);
  insertArticle.run('关于做好秋冬季宫观安全防火工作的通知', '各宫观应加强值守巡查，完善消防设施检查台账，严格落实安全责任。', '秋冬季宫观安全防火工作通知。', '通知公告', users.admin, 'draft', null, 0);

  const insertSetting = db.prepare('INSERT INTO settings (key, value, label) VALUES (?, ?, ?)');
  insertSetting.run('site_name', '青岛市道教协会', '网站名称');
  insertSetting.run('site_email', 'qddjxh@163.com', '联系邮箱');
  insertSetting.run('site_phone', '0532-82877666', '联系电话');
  insertSetting.run('site_address', '山东省青岛市市南区太平路19号', '地址');
  insertSetting.run('login_lock_count', '5', '登录失败锁定次数');
  insertSetting.run('auto_backup', 'false', '是否开启自动备份');

  db.prepare(`
    INSERT INTO popups (title, image_url, link_url, frequency, start_date, end_date, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run('2024崂山道教文化节，诚邀参与！', '', '', 'daily', '2024-12-01', '2024-12-31', 1);

  const insertBackup = db.prepare('INSERT INTO backups (filename, size, status, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)');
  insertBackup.run('backup_20241220_020000.zip', 268435456, 'success', '历史自动备份', users.admin, '2024-12-20 02:00:00');
  insertBackup.run('backup_20241219_020000.zip', 265289728, 'success', '历史自动备份', users.admin, '2024-12-19 02:00:00');

  const insertLog = db.prepare('INSERT INTO audit_logs (user_id, username, action, module, target, detail, ip) VALUES (?, ?, ?, ?, ?, ?, ?)');
  insertLog.run(users.admin, 'admin', '登录系统', '认证', 'auth', '登录成功', '127.0.0.1');
  insertLog.run(users.editor1, 'editor1', '发布文章', '内容管理', 'article', '发布《2024年度工作总结》', '127.0.0.1');
  insertLog.run(users.admin, 'admin', '审批通过', '审批中心', 'approval', '通过新成员注册申请', '127.0.0.1');
  insertLog.run(users.admin, 'admin', '一键备份', '系统设置', 'backup', '备份成功，大小256MB', '127.0.0.1');
}

function logAction(database, req, action, module, detail, target = '') {
  database.prepare(`
    INSERT INTO audit_logs (user_id, username, action, module, target, detail, ip)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.user?.id || null,
    req.user?.username || 'anonymous',
    action,
    module,
    target,
    detail,
    req.ip || req.headers['x-forwarded-for'] || ''
  );
}

function ok(res, data = {}, message = '成功') {
  return res.json({ code: 0, message, data });
}

function fail(res, message = '错误描述', code = 400, status = 200) {
  return res.status(status).json({ code, message });
}

function listWithPagination(sql, params, page, pageSize, countSql, countParams = params) {
  const safePage = Math.max(Number(page) || 1, 1);
  const safePageSize = Math.min(Math.max(Number(pageSize) || 10, 1), 100);
  const total = db.prepare(countSql).get(...countParams).total;
  const rows = db.prepare(`${sql} LIMIT ? OFFSET ?`).all(...params, safePageSize, (safePage - 1) * safePageSize);
  return { list: rows, total, page: safePage, pageSize: safePageSize };
}

fs.mkdirSync(path.join(__dirname, 'uploads'), { recursive: true });
fs.mkdirSync(path.join(__dirname, 'backups'), { recursive: true });
runSchema();
seed();

module.exports = { db, dbPath, logAction, ok, fail, listWithPagination };
