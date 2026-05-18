const express = require('express');
const cors = require('cors');
const path = require('path');
require('./db');

const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const usersRoutes = require('./routes/users');
const rolesRoutes = require('./routes/roles');
const articlesRoutes = require('./routes/articles');
const mediaRoutes = require('./routes/media');
const approvalsRoutes = require('./routes/approvals');
const logsRoutes = require('./routes/logs');
const settingsRoutes = require('./routes/settings');
const popupsRoutes = require('./routes/popups');
const backupsRoutes = require('./routes/backups');
const searchRoutes = require('./routes/search');
const publicRoutes = require('./routes/public');
const { fail } = require('./db');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:3002',
    'http://127.0.0.1:3002'
  ],
  credentials: true
}));
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/backups', express.static(path.join(__dirname, 'backups')));

app.get('/api/health', (req, res) => res.json({ code: 0, message: '成功', data: { status: 'ok' } }));
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/roles', rolesRoutes);
app.use('/api/articles', articlesRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/approvals', approvalsRoutes);
app.use('/api/logs', logsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/popups', popupsRoutes);
app.use('/api/backups', backupsRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/public', publicRoutes);

app.use((req, res) => fail(res, '接口不存在', 404, 404));
app.use((error, req, res, next) => {
  console.error(error);
  return fail(res, error.message || '服务器内部错误', 500, 500);
});

app.listen(PORT, () => {
  console.log(`Qingdao Taoism admin server running at http://localhost:${PORT}`);
});
