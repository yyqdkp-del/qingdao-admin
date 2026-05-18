const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { db, ok, fail, listWithPagination, logAction } = require('../db');
const { requireAuth } = require('../auth');

const router = express.Router();
router.use(requireAuth);

const allowedExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.mp4', '.mov', '.pdf', '.doc', '.docx', '.xls', '.xlsx'];

function detectFileType(ext) {
  if (['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(ext)) return 'image';
  if (['.mp4', '.mov'].includes(ext)) return 'video';
  return 'document';
}

function getOrigin(req) {
  return `${req.protocol}://${req.get('host')}`;
}

function normalizeMedia(row, req) {
  if (!row) return null;
  const relativeUrl = row.url.startsWith('http') ? new URL(row.url).pathname : row.url;
  const absoluteUrl = row.url.startsWith('http') ? row.url : `${getOrigin(req)}${row.url}`;
  return {
    ...row,
    originalName: row.original_name,
    fileType: row.file_type,
    mimeType: row.mime_type,
    uploaderName: row.uploaderName,
    createdAt: row.created_at,
    url: absoluteUrl,
    relativeUrl
  };
}

const storage = multer.diskStorage({
  destination(req, file, cb) {
    const folder = (req.body.folder || '未分类').replace(/[\\/]/g, '').trim() || '未分类';
    const dest = path.join(__dirname, '..', 'uploads', folder);
    fs.mkdirSync(dest, { recursive: true });
    cb(null, dest);
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedExts.includes(ext)) return cb(new Error('文件格式不支持'));
    cb(null, true);
  }
});

router.get('/', (req, res) => {
  try {
    const { fileType, folder, keyword, page, pageSize } = req.query;
    const where = ["m.status = 'active'"];
    const params = [];
    if (fileType) {
      where.push('m.file_type = ?');
      params.push(fileType);
    }
    if (folder) {
      where.push('m.folder = ?');
      params.push(folder);
    }
    if (keyword) {
      where.push('(m.filename LIKE ? OR m.original_name LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`);
    }
    const whereSql = `WHERE ${where.join(' AND ')}`;
    const data = listWithPagination(
      `SELECT m.*, u.real_name AS uploaderName FROM media m LEFT JOIN users u ON u.id = m.uploader_id ${whereSql} ORDER BY m.created_at DESC`,
      params,
      page,
      pageSize,
      `SELECT COUNT(*) AS total FROM media m LEFT JOIN users u ON u.id = m.uploader_id ${whereSql}`
    );
    data.list = data.list.map((item) => normalizeMedia(item, req));
    data.folders = db.prepare("SELECT DISTINCT folder FROM media WHERE status = 'active' ORDER BY folder").all().map((row) => row.folder);
    return ok(res, data);
  } catch (error) {
    return fail(res, error.message || '获取媒体列表失败', 500, 500);
  }
});

router.post('/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) return fail(res, '请选择上传文件');
    const ext = path.extname(req.file.originalname).toLowerCase();
    const folder = (req.body.folder || '未分类').replace(/[\\/]/g, '').trim() || '未分类';
    const relativeUrl = `/uploads/${encodeURIComponent(folder)}/${req.file.filename}`;
    const fileType = detectFileType(ext);
    const result = db.prepare(`
      INSERT INTO media (filename, original_name, file_type, mime_type, size, url, folder, uploader_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(req.file.filename, req.file.originalname, fileType, req.file.mimetype, req.file.size, relativeUrl, folder, req.user.id);
    const row = db.prepare('SELECT * FROM media WHERE id = ?').get(result.lastInsertRowid);
    const media = normalizeMedia(row, req);
    logAction(db, req, '上传文件', '媒体库', `上传文件 ${req.file.originalname}`, 'media');
    return ok(res, media);
  } catch (error) {
    return fail(res, error.message || '上传文件失败', 500, 500);
  }
});

router.delete('/:id', (req, res) => {
  try {
    const media = db.prepare('SELECT * FROM media WHERE id = ?').get(req.params.id);
    if (!media) return fail(res, '文件不存在', 404, 404);
    db.prepare("UPDATE media SET status = 'deleted' WHERE id = ?").run(req.params.id);
    logAction(db, req, '删除文件', '媒体库', `删除文件 ${media.original_name}`, 'media');
    return ok(res);
  } catch (error) {
    return fail(res, error.message || '删除文件失败', 500, 500);
  }
});

module.exports = router;
