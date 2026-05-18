const express = require('express');
const { db, ok, fail, logAction } = require('../db');
const { requireAuth, requireAdmin } = require('../auth');

const router = express.Router();
router.use(requireAuth, requireAdmin);

router.get('/', (req, res) => {
  const list = db.prepare('SELECT * FROM popups ORDER BY created_at DESC').all();
  return ok(res, { list });
});

router.post('/', (req, res) => {
  const { title, imageUrl, linkUrl, frequency, startDate, endDate, isActive } = req.body;
  if (!title) return fail(res, '请输入弹窗标题');
  const result = db.prepare(`
    INSERT INTO popups (title, image_url, link_url, frequency, start_date, end_date, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(title, imageUrl || '', linkUrl || '', frequency || 'daily', startDate || null, endDate || null, isActive ? 1 : 0);
  logAction(db, req, '新增弹窗', '系统设置', `新增弹窗 ${title}`, 'popup');
  return ok(res, { id: result.lastInsertRowid });
});

router.put('/:id', (req, res) => {
  const { title, imageUrl, linkUrl, frequency, startDate, endDate, isActive } = req.body;
  if (!title) return fail(res, '请输入弹窗标题');
  db.prepare(`
    UPDATE popups
    SET title = ?, image_url = ?, link_url = ?, frequency = ?, start_date = ?, end_date = ?,
        is_active = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(title, imageUrl || '', linkUrl || '', frequency || 'daily', startDate || null, endDate || null, isActive ? 1 : 0, req.params.id);
  logAction(db, req, '编辑弹窗', '系统设置', `编辑弹窗 ${title}`, 'popup');
  return ok(res);
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM popups WHERE id = ?').run(req.params.id);
  logAction(db, req, '删除弹窗', '系统设置', `删除弹窗 ID ${req.params.id}`, 'popup');
  return ok(res);
});

router.patch('/:id/toggle', (req, res) => {
  const popup = db.prepare('SELECT * FROM popups WHERE id = ?').get(req.params.id);
  if (!popup) return fail(res, '弹窗不存在', 404, 404);
  const next = popup.is_active ? 0 : 1;
  db.prepare('UPDATE popups SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(next, req.params.id);
  logAction(db, req, '切换弹窗状态', '系统设置', `${popup.title} 状态切换为 ${next ? '启用' : '停用'}`, 'popup');
  return ok(res, { isActive: next });
});

module.exports = router;
