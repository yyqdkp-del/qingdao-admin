const jwt = require('jsonwebtoken');
const { db, fail } = require('./db');

const JWT_SECRET = process.env.JWT_SECRET || 'qingdao-taoism-admin-secret';
const JWT_EXPIRES_IN = '7d';

function toSafeUser(row) {
  if (!row) return null;
  const permissions = row.permissions ? JSON.parse(row.permissions) : [];
  return {
    id: row.id,
    username: row.username,
    realName: row.real_name,
    email: row.email,
    phone: row.phone,
    avatar: row.avatar,
    status: row.status,
    roleId: row.role_id,
    roleName: row.role_name,
    roleLabel: row.role_label,
    permissions,
    lastLogin: row.last_login,
    createdAt: row.created_at
  };
}

function getUserById(id) {
  const row = db.prepare(`
    SELECT u.*, r.name AS role_name, r.label AS role_label, r.permissions
    FROM users u
    LEFT JOIN roles r ON r.id = u.role_id
    WHERE u.id = ?
  `).get(id);
  return toSafeUser(row);
}

function signToken(user) {
  return jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return fail(res, '请先登录', 401, 401);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = getUserById(payload.id);
    if (!user || user.status !== 'active') return fail(res, '账号不可用或登录已失效', 401, 401);
    req.user = user;
    next();
  } catch (error) {
    return fail(res, '登录已过期，请重新登录', 401, 401);
  }
}

function isAdmin(user) {
  return ['super_admin', 'admin'].includes(user?.roleName);
}

function isSuperAdmin(user) {
  return user?.roleName === 'super_admin';
}

function requireAdmin(req, res, next) {
  if (!isAdmin(req.user)) return fail(res, '权限不足', 403, 403);
  next();
}

function requireSuperAdmin(req, res, next) {
  if (!isSuperAdmin(req.user)) return fail(res, '仅超级管理员可操作', 403, 403);
  next();
}

module.exports = { signToken, getUserById, requireAuth, requireAdmin, requireSuperAdmin, isAdmin, isSuperAdmin, toSafeUser };
