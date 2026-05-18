const express = require('express');
const { db, ok, fail, logAction } = require('../db');
const { requireAuth, requireSuperAdmin } = require('../auth');

const router = express.Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const roles = db.prepare('SELECT * FROM roles ORDER BY id').all().map((role) => ({
    ...role,
    permissions: JSON.parse(role.permissions || '[]'),
    createdAt: role.created_at
  }));
  return ok(res, { list: roles });
});

router.put('/:id', requireSuperAdmin, (req, res) => {
  const { label, description, permissions } = req.body;
  const role = db.prepare('SELECT * FROM roles WHERE id = ?').get(req.params.id);
  if (!role) return fail(res, '角色不存在');
  if (role.name === 'super_admin') return fail(res, '超级管理员权限不可修改');
  db.prepare('UPDATE roles SET label = ?, description = ?, permissions = ? WHERE id = ?')
    .run(label, description || '', JSON.stringify(permissions || []), req.params.id);
  logAction(db, req, '更新角色', '角色权限', `更新角色 ${role.name}`, 'role');
  return ok(res);
});

module.exports = router;
