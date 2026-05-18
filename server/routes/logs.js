const express = require('express');
const { db, ok, listWithPagination } = require('../db');
const { requireAuth, requireAdmin } = require('../auth');

const router = express.Router();

router.get('/', requireAuth, requireAdmin, (req, res) => {
  const { module, username, keyword, page, pageSize } = req.query;
  const where = [];
  const params = [];
  if (module) {
    where.push('module = ?');
    params.push(module);
  }
  if (username) {
    where.push('username LIKE ?');
    params.push(`%${username}%`);
  }
  if (keyword) {
    where.push('(action LIKE ? OR detail LIKE ? OR target LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const data = listWithPagination(
    `SELECT * FROM audit_logs ${whereSql} ORDER BY created_at DESC`,
    params,
    page,
    pageSize || 20,
    `SELECT COUNT(*) AS total FROM audit_logs ${whereSql}`
  );
  return ok(res, data);
});

module.exports = router;
