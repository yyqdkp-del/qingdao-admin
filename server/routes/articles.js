const express = require('express');
const { db, ok, fail, listWithPagination, logAction } = require('../db');
const { requireAuth, isAdmin } = require('../auth');

const router = express.Router();
router.use(requireAuth);

function canModifyArticle(user, article) {
  return isAdmin(user) || article.author_id === user.id;
}

router.get('/', (req, res) => {
  const { status, category, keyword, page, pageSize } = req.query;
  const where = [];
  const params = [];
  if (status) {
    where.push('a.status = ?');
    params.push(status);
  }
  if (category) {
    where.push('a.category = ?');
    params.push(category);
  }
  if (keyword) {
    where.push('(a.title LIKE ? OR a.summary LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const data = listWithPagination(
    `SELECT a.*, u.real_name AS authorName, u.username AS authorUsername
     FROM articles a LEFT JOIN users u ON u.id = a.author_id
     ${whereSql} ORDER BY a.created_at DESC`,
    params,
    page,
    pageSize,
    `SELECT COUNT(*) AS total FROM articles a LEFT JOIN users u ON u.id = a.author_id ${whereSql}`
  );
  return ok(res, data);
});

router.get('/:id', (req, res) => {
  const article = db.prepare(`
    SELECT a.*, u.real_name AS authorName, u.username AS authorUsername
    FROM articles a LEFT JOIN users u ON u.id = a.author_id WHERE a.id = ?
  `).get(req.params.id);
  if (!article) return fail(res, '文章不存在', 404, 404);
  return ok(res, { article });
});

router.post('/', (req, res) => {
  const { title, content, summary, cover, category, status } = req.body;
  if (!title) return fail(res, '请输入文章标题');
  const finalStatus = status === 'published' && isAdmin(req.user) ? 'published' : status === 'draft' ? 'draft' : 'pending';
  const publishedAt = finalStatus === 'published' ? new Date().toISOString() : null;
  const result = db.prepare(`
    INSERT INTO articles (title, content, summary, cover, category, author_id, status, published_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(title, content || '', summary || '', cover || '', category || '协会动态', req.user.id, finalStatus, publishedAt);
  logAction(db, req, '新增文章', '内容管理', `新增文章《${title}》`, 'article');
  return ok(res, { id: result.lastInsertRowid });
});

router.put('/:id', (req, res) => {
  const article = db.prepare('SELECT * FROM articles WHERE id = ?').get(req.params.id);
  if (!article) return fail(res, '文章不存在', 404, 404);
  if (!canModifyArticle(req.user, article)) return fail(res, '只能编辑自己的文章', 403, 403);
  const { title, content, summary, cover, category, status } = req.body;
  const finalStatus = status === 'published' && isAdmin(req.user) ? 'published' : status === 'draft' ? 'draft' : 'pending';
  const publishedAt = finalStatus === 'published' ? (article.published_at || new Date().toISOString()) : article.published_at;
  db.prepare(`
    UPDATE articles
    SET title = ?, content = ?, summary = ?, cover = ?, category = ?, status = ?, published_at = ?,
        reject_reason = NULL, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(title, content || '', summary || '', cover || '', category || '协会动态', finalStatus, publishedAt, req.params.id);
  logAction(db, req, '编辑文章', '内容管理', `编辑文章《${title}》`, 'article');
  return ok(res);
});

router.patch('/:id/status', (req, res) => {
  if (!isAdmin(req.user)) return fail(res, '权限不足', 403, 403);
  const { status, rejectReason } = req.body;
  if (!['draft', 'pending', 'published', 'rejected', 'offline'].includes(status)) return fail(res, '状态不合法');
  const article = db.prepare('SELECT * FROM articles WHERE id = ?').get(req.params.id);
  if (!article) return fail(res, '文章不存在', 404, 404);
  db.prepare(`
    UPDATE articles
    SET status = ?, reject_reason = ?, published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, CURRENT_TIMESTAMP) ELSE published_at END,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(status, status === 'rejected' ? (rejectReason || '未通过审核') : null, status, req.params.id);
  logAction(db, req, '变更文章状态', '内容管理', `文章《${article.title}》状态变更为 ${status}`, 'article');
  return ok(res);
});

router.delete('/:id', (req, res) => {
  const article = db.prepare('SELECT * FROM articles WHERE id = ?').get(req.params.id);
  if (!article) return fail(res, '文章不存在', 404, 404);
  if (!canModifyArticle(req.user, article)) return fail(res, '只能删除自己的文章', 403, 403);
  db.prepare('DELETE FROM articles WHERE id = ?').run(req.params.id);
  logAction(db, req, '删除文章', '内容管理', `删除文章《${article.title}》`, 'article');
  return ok(res);
});

module.exports = router;
