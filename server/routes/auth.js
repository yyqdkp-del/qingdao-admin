const express = require('express');
const bcrypt = require('bcryptjs');
const { db, ok, fail, logAction } = require('../db');
const { signToken, requireAuth, getUserById } = require('../auth');

const router = express.Router();

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return fail(res, '请输入用户名和密码');

  const row = db.prepare(`
    SELECT u.*, r.name AS role_name, r.label AS role_label, r.permissions
    FROM users u
    LEFT JOIN roles r ON r.id = u.role_id
    WHERE u.username = ?
  `).get(username);
  if (!row || !bcrypt.compareSync(password, row.password)) return fail(res, '用户名或密码错误');
  if (row.status !== 'active') return fail(res, '账号尚未激活或已禁用');

  db.prepare('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?').run(row.id);
  const user = getUserById(row.id);
  const token = signToken(user);
  req.user = user;
  logAction(db, req, '登录系统', '认证', '登录成功', 'auth');
  return ok(res, { token, user });
});

router.get('/me', requireAuth, (req, res) => ok(res, { user: req.user }));

router.post('/change-password', requireAuth, (req, res) => {
  const { oldPassword, newPassword } = req.body;
  if (!oldPassword || !newPassword) return fail(res, '请输入原密码和新密码');
  if (newPassword.length < 6) return fail(res, '新密码至少6位');
  const row = db.prepare('SELECT password FROM users WHERE id = ?').get(req.user.id);
  if (!bcrypt.compareSync(oldPassword, row.password)) return fail(res, '原密码错误');
  db.prepare('UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(bcrypt.hashSync(newPassword, 10), req.user.id);
  logAction(db, req, '修改密码', '认证', '用户修改登录密码', 'auth');
  return ok(res);
});

module.exports = router;
