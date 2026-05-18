const express = require('express');
const { db, ok, fail, logAction } = require('../db');
const { requireAuth, isAdmin } = require('../auth');
const { sendMail } = require('../utils/mailer');

const router = express.Router();
router.use(requireAuth);

function approvalQuery(id) {
  return db.prepare(`
    SELECT a.*, applicant.real_name AS applicantName, applicant.username AS applicantUsername, applicant.email AS applicantEmail,
           approver.real_name AS approverName
    FROM approvals a
    LEFT JOIN users applicant ON applicant.id = a.applicant_id
    LEFT JOIN users approver ON approver.id = a.approver_id
    WHERE a.id = ?
  `).get(id);
}

function loginUrl(req) {
  return `${req.protocol}://${req.get('host').replace(':3001', ':3000')}/login`;
}

router.get('/', (req, res) => {
  try {
    const { status, type, tab } = req.query;
    const where = [];
    const params = [];
    if (status) {
      where.push('a.status = ?');
      params.push(status);
    }
    if (type) {
      where.push('a.type = ?');
      params.push(type);
    }
    if (tab === 'mine') {
      where.push('a.applicant_id = ?');
      params.push(req.user.id);
    }
    if (tab === 'todo') {
      if (!isAdmin(req.user)) return ok(res, { list: [], pendingCount: 0 });
      where.push("a.status = 'pending'");
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const list = db.prepare(`
      SELECT a.*, applicant.real_name AS applicantName, applicant.username AS applicantUsername,
             approver.real_name AS approverName
      FROM approvals a
      LEFT JOIN users applicant ON applicant.id = a.applicant_id
      LEFT JOIN users approver ON approver.id = a.approver_id
      ${whereSql}
      ORDER BY a.created_at DESC
    `).all(...params);
    const pendingCount = db.prepare("SELECT COUNT(*) AS count FROM approvals WHERE status = 'pending'").get().count;
    return ok(res, { list, pendingCount });
  } catch (error) {
    return fail(res, error.message || '获取审批列表失败', 500, 500);
  }
});

router.post('/', (req, res) => {
  try {
    const { type, title, description } = req.body;
    if (!type || !title) return fail(res, '请填写审批类型和标题');
    const result = db.prepare(`
      INSERT INTO approvals (type, title, description, applicant_id, status)
      VALUES (?, ?, ?, ?, 'pending')
    `).run(type, title, description || '', req.user.id);
    logAction(db, req, '发起审批', '审批中心', `发起审批 ${title}`, 'approval');
    return ok(res, { id: result.lastInsertRowid });
  } catch (error) {
    return fail(res, error.message || '发起审批失败', 500, 500);
  }
});

router.patch('/:id/approve', async (req, res) => {
  try {
    if (!isAdmin(req.user)) return fail(res, '权限不足', 403, 403);
    const approval = approvalQuery(req.params.id);
    if (!approval) return fail(res, '审批不存在', 404, 404);
    db.prepare(`
      UPDATE approvals SET status = 'approved', approver_id = ?, reject_reason = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(req.user.id, req.params.id);
    if (approval.type === 'register' && approval.target_type === 'user' && approval.target_id) {
      db.prepare("UPDATE users SET status = 'active', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(approval.target_id);
    }
    await sendMail(
      approval.applicantEmail,
      '【青岛市道教协会】您的申请已通过',
      `<div style="font-family:serif;line-height:1.8"><h2>您的申请已通过</h2><p>申请标题：${approval.title}</p><p>通过时间：${new Date().toLocaleString('zh-CN')}</p><p>请登录后台查看详情：<a href="${loginUrl(req)}">${loginUrl(req)}</a></p></div>`
    );
    logAction(db, req, '审批通过', '审批中心', `通过审批 ${approval.title}`, 'approval');
    return ok(res);
  } catch (error) {
    return fail(res, error.message || '审批通过失败', 500, 500);
  }
});

router.patch('/:id/reject', async (req, res) => {
  try {
    if (!isAdmin(req.user)) return fail(res, '权限不足', 403, 403);
    const { rejectReason } = req.body;
    if (!rejectReason) return fail(res, '请填写驳回原因');
    const approval = approvalQuery(req.params.id);
    if (!approval) return fail(res, '审批不存在', 404, 404);
    db.prepare(`
      UPDATE approvals SET status = 'rejected', approver_id = ?, reject_reason = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(req.user.id, rejectReason, req.params.id);
    await sendMail(
      approval.applicantEmail,
      '【青岛市道教协会】您的申请未通过',
      `<div style="font-family:serif;line-height:1.8"><h2>您的申请未通过</h2><p>申请标题：${approval.title}</p><p>驳回原因：${rejectReason}</p><p>请完善资料后重新提交申请。</p></div>`
    );
    logAction(db, req, '审批驳回', '审批中心', `驳回审批 ${approval.title}：${rejectReason}`, 'approval');
    return ok(res);
  } catch (error) {
    return fail(res, error.message || '审批驳回失败', 500, 500);
  }
});

module.exports = router;
