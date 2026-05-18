const express = require('express');
const { db, ok, fail } = require('../db');

const router = express.Router();

function normalizeArticle(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    summary: row.summary,
    category: row.category,
    published_at: row.published_at,
    view_count: row.view_count,
    author_name: row.author_name
  };
}

router.get('/articles', (req, res) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
    const { category } = req.query;
    const where = ["a.status = 'published'"];
    const params = [];

    if (category) {
      where.push('a.category = ?');
      params.push(category);
    }

    const whereSql = `WHERE ${where.join(' AND ')}`;
    const total = db.prepare(`SELECT COUNT(*) AS total FROM articles a ${whereSql}`).get(...params).total;
    const list = db.prepare(`
      SELECT a.id, a.title, a.summary, a.category, a.published_at, a.view_count
      FROM articles a
      ${whereSql}
      ORDER BY COALESCE(a.published_at, a.created_at) DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, (page - 1) * limit);

    return ok(res, { list, total, page });
  } catch (error) {
    return fail(res, error.message || '获取文章列表失败', 500, 500);
  }
});

router.get('/articles/:id', (req, res) => {
  try {
    const article = db.prepare(`
      SELECT a.id, a.title, a.content, a.summary, a.category, a.published_at, a.view_count,
             u.real_name AS author_name
      FROM articles a
      LEFT JOIN users u ON u.id = a.author_id
      WHERE a.id = ? AND a.status = 'published'
    `).get(req.params.id);

    if (!article) return fail(res, '该文章不存在', 404, 404);

    db.prepare('UPDATE articles SET view_count = view_count + 1 WHERE id = ?').run(req.params.id);
    return ok(res, normalizeArticle({ ...article, view_count: article.view_count + 1 }));
  } catch (error) {
    return fail(res, error.message || '获取文章详情失败', 500, 500);
  }
});

router.get('/temples', (req, res) => {
  return ok(res, {
    list: [
      { id: 1, name: '崂山太清宫', address: '山东省青岛市崂山区', description: '崂山道教文化的重要宫观。' },
      { id: 2, name: '青岛湛山寺周边道教文化点', address: '山东省青岛市市南区', description: '展示青岛本地宗教文化交流脉络。' }
    ]
  });
});

router.get('/popup', (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const popup = db.prepare(`
      SELECT id, title, image_url, link_url, frequency, start_date, end_date, is_active
      FROM popups
      WHERE is_active = 1
        AND (start_date IS NULL OR start_date <= ?)
        AND (end_date IS NULL OR end_date >= ?)
      ORDER BY updated_at DESC, created_at DESC
      LIMIT 1
    `).get(today, today);

    return ok(res, popup || null);
  } catch (error) {
    return fail(res, error.message || '获取弹窗失败', 500, 500);
  }
});

module.exports = router;
