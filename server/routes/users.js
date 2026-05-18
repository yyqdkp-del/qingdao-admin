const express = require('express');
const bcrypt = require('bcryptjs');
const { db, ok, fail, listWithPagination, logAction } = require('../db');
const { requireAuth, requireAdmin, requireSuperAdmin } = require('../auth');

const router = express.Router();
router.use(requireAuth);

router.get('/', requireAdmin, (req, res) => {
  const { status, role, keyword, page, pageSize } = req.query;
  const where = [];
  const params = [];
  if (status) {
    where.push('u.status = ?');
    params.push(status);
  }
  if (role) {
    where.push('r.name = ?');
    params.push(role);
  }
  if (keyword) {
    where.push('(u.username LIKE ? OR u.real_name LIKE ? OR u.email LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const data = listWithPagination(
    `SELECT u.id, u.username, u.real_name AS realName, u.email, u.phone, u.status, u.avatar,
            u.last_login AS lastLogin, u.created_at AS createdAt, r.id AS roleId,
            r.name AS roleName, r.label AS roleLabel
     FROM users u LEFT JOIN roles r ON r.id = u.role_id ${whereSql} ORDER BY u.created_at DESC`,
    params,
    page,
    pageSize,
    `SELECT COUNT(*) AS total FROM users u LEFT JOIN roles r ON r.id = u.role_id ${whereSql}`
  );
  return ok(res, data);
});

router.post('/', requireAdmin, (req, res) => {
  const { username, password, realName, email, phone, roleId } = req.body;
  if (!username || !password || !realName || !email || !roleId) return fail(res, '请填写必填项');
  try {
    const result = db.prepare(`
      INSERT INTO users (username, password, real_name, email, phone, role_id, status)
      VALUES (?, ?, ?, ?, ?, ?, 'active')
    `).run(username, bcrypt.hashSync(password, 10), realName, email, phone || '', roleId);
    logAction(db, req, '新增用户', '人员管理', `新增用户 ${username}`, 'user');
    return ok(res, { id: result.lastInsertRowid });
  } catch (error) {
    return fail(res, error.message.includes('UNIQUE') ? '用户名或邮箱已存在' : '新增用户失败');
  }
});

router.put('/:id', requireAdmin, (req, res) => {
  const { realName, email, phone, roleId, status, password } = req.body;
  if (!realName || !email || !roleId || !status) return fail(res, '请填写必填项');
  try {
    db.prepare(`
      UPDATE users SET real_name = ?, email = ?, phone = ?, role_id = ?, status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(realName, email, phone || '', roleId, status, req.params.id);
    if (password) {
      db.prepare('UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(bcrypt.hashSync(password, 10), req.params.id);
    }
    logAction(db, req, '编辑用户', '人员管理', `更新用户 ID ${req.params.id}`, 'user');
    return ok(res);
  } catch (error) {
    return fail(res, error.message.includes('UNIQUE') ? '邮箱已存在' : '更新用户失败');
  }
});

router.delete('/:id', requireSuperAdmin, (req, res) => {
  db.prepare("UPDATE users SET status = 'disabled', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(req.params.id);
  logAction(db, req, '禁用用户', '人员管理', `禁用用户 ID ${req.params.id}`, 'user');
  return ok(res);
});

module.exports = router;
