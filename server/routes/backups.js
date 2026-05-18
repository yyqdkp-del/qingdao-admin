const express = require('express');
const path = require('path');
const fs = require('fs');
const { db, dbPath, ok, fail, logAction } = require('../db');
const { requireAuth, requireAdmin } = require('../auth');

const router = express.Router();
router.use(requireAuth, requireAdmin);

function pad(value) {
  return String(value).padStart(2, '0');
}

function buildTimestamp(date = new Date()) {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

router.get('/', (req, res) => {
  try {
    const list = db.prepare('SELECT * FROM backups ORDER BY created_at DESC').all();
    return ok(res, { list });
  } catch (error) {
    return fail(res, error.message || '获取备份列表失败', 500, 500);
  }
});

router.post('/trigger', (req, res) => {
  try {
    const backupDir = path.join(__dirname, '..', 'backups');
    fs.mkdirSync(backupDir, { recursive: true });
    const filename = `backup_${buildTimestamp()}.db`;
    const target = path.join(backupDir, filename);
    fs.copyFileSync(dbPath, target);
    const size = fs.statSync(target).size;
    const result = db.prepare(`
      INSERT INTO backups (filename, size, status, note, created_by)
      VALUES (?, ?, 'success', ?, ?)
    `).run(filename, size, '手动一键备份', req.user.id);
    const backup = db.prepare('SELECT * FROM backups WHERE id = ?').get(result.lastInsertRowid);
    logAction(db, req, '一键备份', '系统设置', `备份成功：${filename}`, 'backup');
    return ok(res, { filename: backup.filename, size: backup.size, createdAt: backup.created_at, backup });
  } catch (error) {
    logAction(db, req, '一键备份失败', '系统设置', error.message || '备份失败', 'backup');
    return fail(res, error.message || '触发备份失败', 500, 500);
  }
});

router.get('/download/:filename', (req, res) => {
  try {
    const { filename } = req.params;
    if (!/^backup_\d{8}_\d{6}\.db$/.test(filename)) {
      return fail(res, '备份文件名不合法', 400, 400);
    }
    const filePath = path.join(__dirname, '..', 'backups', filename);
    if (!fs.existsSync(filePath)) return fail(res, '备份文件不存在', 404, 404);
    logAction(db, req, '下载备份', '系统设置', `下载备份文件 ${filename}`, 'backup');
    return res.download(filePath, filename);
  } catch (error) {
    return fail(res, error.message || '下载备份失败', 500, 500);
  }
});

module.exports = router;
