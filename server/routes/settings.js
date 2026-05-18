const express = require('express');
const { db, ok, fail, logAction } = require('../db');
const { requireAuth, requireAdmin } = require('../auth');
const { sendMail } = require('../utils/mailer');

const router = express.Router();
router.use(requireAuth, requireAdmin);

router.get('/', (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM settings ORDER BY key').all();
    const settings = {};
    rows.forEach((row) => {
      settings[row.key] = row.value;
    });
    return ok(res, { settings, list: rows });
  } catch (error) {
    return fail(res, error.message || '获取设置失败', 500, 500);
  }
});

router.put('/', (req, res) => {
  try {
    const upsert = db.prepare(`
      INSERT INTO settings (key, value, label, updated_at)
      VALUES (?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
    `);
    const tx = db.transaction((entries) => {
      entries.forEach(([key, value]) => upsert.run(key, String(value ?? ''), key));
    });
    tx(Object.entries(req.body || {}));
    logAction(db, req, '更新设置', '系统设置', '批量更新系统设置', 'settings');
    return ok(res);
  } catch (error) {
    return fail(res, error.message || '更新设置失败', 500, 500);
  }
});

router.post('/test-email', async (req, res) => {
  try {
    const result = await sendMail(
      req.user.email,
      '【青岛市道教协会】SMTP测试邮件',
      `<div style="font-family:serif;line-height:1.8"><h2>SMTP测试邮件</h2><p>${req.user.realName || req.user.username}，您好：</p><p>这是一封来自青岛市道教协会后台管理系统的测试邮件。</p><p>发送时间：${new Date().toLocaleString('zh-CN')}</p></div>`
    );
    logAction(db, req, '测试发送邮件', '系统设置', `向 ${req.user.email} 发送测试邮件`, 'settings');
    return ok(res, { result });
  } catch (error) {
    logAction(db, req, '测试发送邮件失败', '系统设置', error.message || '发送失败', 'settings');
    return fail(res, error.message || '测试邮件发送失败', 500, 500);
  }
});

module.exports = router;
