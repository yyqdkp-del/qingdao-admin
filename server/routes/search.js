const express = require('express');
const { db, ok, fail, logAction } = require('../db');
const { requireAuth, isAdmin } = require('../auth');

const router = express.Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) return ok(res, { articles: [], users: [] });
    const keyword = `%${q}%`;
    const articles = db.prepare(`
      SELECT a.id, a.title, a.category, a.status, a.published_at AS publishedAt, u.real_name AS authorName
      FROM articles a
      LEFT JOIN users u ON u.id = a.author_id
      WHERE a.title LIKE ?
      ORDER BY a.updated_at DESC
      LIMIT 20
    `).all(keyword);
    const users = isAdmin(req.user)
      ? db.prepare(`
          SELECT u.id, u.username, u.real_name AS realName, r.label AS roleLabel, r.name AS roleName
          FROM users u
          LEFT JOIN roles r ON r.id = u.role_id
          WHERE u.username LIKE ? OR u.real_name LIKE ?
          ORDER BY u.created_at DESC
          LIMIT 20
        `).all(keyword, keyword)
      : [];
    logAction(db, req, '全站搜索', '搜索', `搜索关键词：${q}`, 'search');
    return ok(res, { articles, users });
  } catch (error) {
    return fail(res, error.message || '搜索失败', 500, 500);
  }
});

module.exports = router;
