const express = require('express');
const { db, ok } = require('../db');
const { requireAuth } = require('../auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const pendingApprovals = db.prepare("SELECT COUNT(*) AS count FROM approvals WHERE status = 'pending'").get().count;
  const todayPublished = db.prepare("SELECT COUNT(*) AS count FROM articles WHERE status = 'published' AND date(published_at) = date('now')").get().count;
  const activeMembers = db.prepare("SELECT COUNT(*) AS count FROM users WHERE status = 'active'").get().count;
  const mediaFiles = db.prepare("SELECT COUNT(*) AS count FROM media WHERE status = 'active'").get().count;
  const latestLogs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 10').all();
  const categoryStats = db.prepare(`
    SELECT category, COUNT(*) AS count
    FROM articles
    GROUP BY category
    ORDER BY count DESC
  `).all();

  return ok(res, {
    stats: { pendingApprovals, todayPublished, activeMembers, mediaFiles },
    latestLogs,
    categoryStats
  });
});

module.exports = router;
