import React, { useEffect, useState } from 'react';
import { Button, Card, Form, Input, InputNumber, Modal, Popconfirm, Space, Switch, Table, Tabs, message } from 'antd';
import {
  createPopup,
  deletePopup,
  downloadBackup,
  getBackups,
  getLogs,
  getPopups,
  getSettings,
  testEmail,
  togglePopup,
  triggerBackup,
  updatePopup,
  updateSettings
} from '../../api';

function formatSize(size) {
  if (!size) return '-';
  if (size >= 1024 * 1024 * 1024) return `${(size / 1024 / 1024 / 1024).toFixed(2)} GB`;
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(2)} MB`;
  return `${(size / 1024).toFixed(1)} KB`;
}

export default function Settings() {
  const [siteForm] = Form.useForm();
  const [securityForm] = Form.useForm();
  const [popupForm] = Form.useForm();
  const [popups, setPopups] = useState([]);
  const [backups, setBackups] = useState([]);
  const [logs, setLogs] = useState({ list: [], total: 0, page: 1, pageSize: 20 });
  const [logFilters, setLogFilters] = useState({ page: 1, pageSize: 20 });
  const [popupOpen, setPopupOpen] = useState(false);
  const [editingPopup, setEditingPopup] = useState(null);
  const [backupLoading, setBackupLoading] = useState(false);
  const [emailTesting, setEmailTesting] = useState(false);

  const loadAll = async () => {
    try {
      const [settingsData, popupData, backupData, logData] = await Promise.all([
        getSettings(),
        getPopups(),
        getBackups(),
        getLogs(logFilters)
      ]);
      siteForm.setFieldsValue(settingsData.settings);
      securityForm.setFieldsValue({
        login_lock_count: Number(settingsData.settings.login_lock_count || 5),
        auto_backup: settingsData.settings.auto_backup === 'true'
      });
      setPopups(popupData.list || []);
      setBackups(backupData.list || []);
      setLogs(logData);
    } catch (error) {
      message.error(error.message || '加载系统设置失败');
    }
  };

  useEffect(() => {
    loadAll();
  }, [logFilters]);

  const saveSite = async () => {
    try {
      const values = await siteForm.validateFields();
      await updateSettings(values);
      message.success('站点配置已保存');
    } catch (error) {
      if (error?.errorFields) return;
      message.error(error.message || '保存站点配置失败');
    }
  };

  const sendTestEmail = async () => {
    setEmailTesting(true);
    try {
      await testEmail();
      message.success('测试邮件已发送');
    } catch (error) {
      message.error(error.message || '测试邮件发送失败');
    } finally {
      setEmailTesting(false);
    }
  };

  const saveSecurity = async () => {
    try {
      const values = await securityForm.validateFields();
      await updateSettings({
        login_lock_count: String(values.login_lock_count),
        auto_backup: String(values.auto_backup)
      });
      message.success('安全设置已保存');
    } catch (error) {
      message.error(error.message || '保存安全设置失败');
    }
  };

  const openPopupModal = (record) => {
    setEditingPopup(record || null);
    setPopupOpen(true);
    if (record) {
      popupForm.setFieldsValue({
        title: record.title,
        imageUrl: record.image_url,
        linkUrl: record.link_url,
        frequency: record.frequency,
        startDate: record.start_date,
        endDate: record.end_date,
        isActive: !!record.is_active
      });
    } else {
      popupForm.resetFields();
    }
  };

  const savePopup = async () => {
    try {
      const values = await popupForm.validateFields();
      if (editingPopup) {
        await updatePopup(editingPopup.id, values);
        message.success('弹窗已更新');
      } else {
        await createPopup(values);
        message.success('弹窗已创建');
      }
      setPopupOpen(false);
      loadAll();
    } catch (error) {
      if (error?.errorFields) return;
      message.error(error.message || '保存弹窗失败');
    }
  };

  const handleBackup = async () => {
    setBackupLoading(true);
    try {
      await triggerBackup();
      message.success('备份成功');
      await loadAll();
    } catch (error) {
      message.error(error.message || '备份失败');
    } finally {
      setBackupLoading(false);
    }
  };

  const latestBackup = backups[0];

  return (
    <>
      <Tabs
        items={[
          {
            key: 'site',
            label: '站点配置',
            children: (
              <Card>
                <Form form={siteForm} layout="vertical" style={{ maxWidth: 720 }}>
                  <Form.Item label="网站名称" name="site_name" rules={[{ required: true, message: '请输入网站名称' }]}>
                    <Input />
                  </Form.Item>
                  <Form.Item label="联系邮箱" name="site_email" rules={[{ required: true, message: '请输入联系邮箱' }]}>
                    <Input />
                  </Form.Item>
                  <Form.Item label="联系电话" name="site_phone" rules={[{ required: true, message: '请输入联系电话' }]}>
                    <Input />
                  </Form.Item>
                  <Form.Item label="地址" name="site_address" rules={[{ required: true, message: '请输入地址' }]}>
                    <Input />
                  </Form.Item>

                  <Card size="small" title="SMTP邮件配置" style={{ marginBottom: 16 }}>
                    <Form.Item label="SMTP服务器" name="SMTP_HOST">
                      <Input placeholder="smtp.163.com" />
                    </Form.Item>
                    <Form.Item label="端口" name="SMTP_PORT">
                      <InputNumber min={1} max={65535} style={{ width: '100%' }} placeholder="465" />
                    </Form.Item>
                    <Form.Item label="账号" name="SMTP_USER">
                      <Input placeholder="your@163.com" />
                    </Form.Item>
                    <Form.Item label="密码/授权码" name="SMTP_PASS">
                      <Input.Password placeholder="邮箱授权码" />
                    </Form.Item>
                    <Form.Item label="发件人名称" name="SMTP_FROM">
                      <Input placeholder="青岛市道教协会<your@163.com>" />
                    </Form.Item>
                  </Card>

                  <Space>
                    <Button type="primary" onClick={saveSite} style={{ background: '#2D5A3D' }}>
                      保存设置
                    </Button>
                    <Button onClick={sendTestEmail} loading={emailTesting}>
                      测试发送
                    </Button>
                  </Space>
                </Form>
              </Card>
            )
          },
          {
            key: 'popup',
            label: '弹窗管理',
            children: (
              <Card
                extra={
                  <Button type="primary" onClick={() => openPopupModal()} style={{ background: '#2D5A3D' }}>
                    + 新建弹窗
                  </Button>
                }
              >
                <Table
                  rowKey="id"
                  dataSource={popups}
                  columns={[
                    { title: '标题', dataIndex: 'title' },
                    {
                      title: '状态',
                      dataIndex: 'is_active',
                      render: (value, record) => <Switch checked={!!value} onChange={() => togglePopup(record.id).then(loadAll)} />
                    },
                    { title: '显示频次', dataIndex: 'frequency' },
                    {
                      title: '有效期',
                      render: (_, record) => `${record.start_date || '-'} ~ ${record.end_date || '-'}`
                    },
                    {
                      title: '操作',
                      render: (_, record) => (
                        <Space>
                          <Button type="link" onClick={() => openPopupModal(record)}>编辑</Button>
                          <Popconfirm title="确认删除？" onConfirm={async () => { await deletePopup(record.id); loadAll(); }}>
                            <Button type="link" danger>删除</Button>
                          </Popconfirm>
                        </Space>
                      )
                    }
                  ]}
                />
              </Card>
            )
          },
          {
            key: 'backup',
            label: '数据备份',
            children: (
              <div>
                <Card style={{ marginBottom: 16 }}>
                  <p>上次备份时间：{latestBackup?.created_at || '-'}</p>
                  <p>文件大小：{formatSize(latestBackup?.size)}</p>
                  <p>状态：{latestBackup?.status || '-'}</p>
                  <Button type="primary" size="large" loading={backupLoading} onClick={handleBackup} style={{ background: '#2D5A3D' }}>
                    立即备份
                  </Button>
                </Card>
                <Table
                  rowKey="id"
                  dataSource={backups}
                  columns={[
                    { title: '时间', dataIndex: 'created_at' },
                    { title: '文件名', dataIndex: 'filename' },
                    { title: '大小', dataIndex: 'size', render: formatSize },
                    { title: '状态', dataIndex: 'status' },
                    {
                      title: '操作',
                      render: (_, record) => (
                        <Button type="link" href={downloadBackup(record.filename)} target="_blank" disabled={!/^backup_\d{8}_\d{6}\.db$/.test(record.filename)}>
                          下载
                        </Button>
                      )
                    }
                  ]}
                />
              </div>
            )
          },
          {
            key: 'logs',
            label: '操作日志',
            children: (
              <div>
                <Space wrap style={{ marginBottom: 16 }}>
                  <Input placeholder="模块" onChange={(e) => setLogFilters((prev) => ({ ...prev, module: e.target.value, page: 1 }))} />
                  <Input placeholder="用户名" onChange={(e) => setLogFilters((prev) => ({ ...prev, username: e.target.value, page: 1 }))} />
                  <Input.Search placeholder="关键词" onSearch={(keyword) => setLogFilters((prev) => ({ ...prev, keyword, page: 1 }))} />
                </Space>
                <Table
                  rowKey="id"
                  dataSource={logs.list}
                  columns={[
                    { title: '时间', dataIndex: 'created_at', width: 180 },
                    { title: '用户', dataIndex: 'username', width: 100 },
                    { title: '模块', dataIndex: 'module', width: 100 },
                    { title: '操作', dataIndex: 'action', width: 120 },
                    { title: '详情', dataIndex: 'detail' },
                    { title: 'IP', dataIndex: 'ip', width: 120 }
                  ]}
                  pagination={{
                    current: logs.page,
                    pageSize: logs.pageSize,
                    total: logs.total,
                    onChange: (page, pageSize) => setLogFilters((prev) => ({ ...prev, page, pageSize }))
                  }}
                />
              </div>
            )
          },
          {
            key: 'security',
            label: '安全设置',
            children: (
              <Card style={{ maxWidth: 520 }}>
                <Form form={securityForm} layout="vertical" initialValues={{ login_lock_count: 5, auto_backup: false }}>
                  <Form.Item label="登录失败锁定次数" name="login_lock_count">
                    <InputNumber min={1} max={20} style={{ width: '100%' }} />
                  </Form.Item>
                  <Form.Item label="是否开启自动备份" name="auto_backup" valuePropName="checked">
                    <Switch />
                  </Form.Item>
                  <Button type="primary" onClick={saveSecurity} style={{ background: '#2D5A3D' }}>
                    保存安全设置
                  </Button>
                </Form>
              </Card>
            )
          }
        ]}
      />

      <Modal title={editingPopup ? '编辑弹窗' : '新建弹窗'} open={popupOpen} onCancel={() => setPopupOpen(false)} onOk={savePopup} destroyOnClose>
        <Form form={popupForm} layout="vertical" initialValues={{ frequency: 'daily', isActive: false }}>
          <Form.Item label="标题" name="title" rules={[{ required: true, message: '请输入弹窗标题' }]}>
            <Input />
          </Form.Item>
          <Form.Item label="封面图URL" name="imageUrl">
            <Input />
          </Form.Item>
          <Form.Item label="跳转链接" name="linkUrl">
            <Input />
          </Form.Item>
          <Form.Item label="显示频次" name="frequency">
            <Input />
          </Form.Item>
          <Form.Item label="开始日期" name="startDate">
            <Input placeholder="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item label="结束日期" name="endDate">
            <Input placeholder="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item label="是否激活" name="isActive" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
