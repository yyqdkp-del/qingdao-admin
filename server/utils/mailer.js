const nodemailer = require('nodemailer');
const { db } = require('../db');

function getSetting(key) {
  try {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
    return row?.value || '';
  } catch (error) {
    return '';
  }
}

function getConfig() {
  return {
    host: process.env.SMTP_HOST || getSetting('SMTP_HOST') || getSetting('smtp_host'),
    port: Number(process.env.SMTP_PORT || getSetting('SMTP_PORT') || getSetting('smtp_port') || 465),
    user: process.env.SMTP_USER || getSetting('SMTP_USER') || getSetting('smtp_user'),
    pass: process.env.SMTP_PASS || getSetting('SMTP_PASS') || getSetting('smtp_pass'),
    from: process.env.SMTP_FROM || getSetting('SMTP_FROM') || getSetting('smtp_from') || getSetting('site_email')
  };
}

async function sendMail(to, subject, html) {
  const config = getConfig();
  if (!config.host || !config.user || !config.pass || !config.from || !to) {
    console.log(`[mailer] SMTP未配置，跳过发送：to=${to || '-'} subject=${subject}`);
    return { skipped: true, message: 'SMTP未配置，已静默跳过' };
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: {
      user: config.user,
      pass: config.pass
    }
  });

  const info = await transporter.sendMail({
    from: config.from,
    to,
    subject,
    html
  });
  return { skipped: false, messageId: info.messageId };
}

module.exports = { sendMail, getConfig };
