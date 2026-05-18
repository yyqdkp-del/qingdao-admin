import React, { useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Layout as AntLayout, Menu, Breadcrumb, Avatar, Dropdown, Badge, Modal, Form, Input, Button, Space, message } from 'antd';
import {
  HomeOutlined,
  FileTextOutlined,
  PictureOutlined,
  CheckCircleOutlined,
  TeamOutlined,
  SafetyOutlined,
  SettingOutlined,
  UserOutlined,
  LogoutOutlined,
  LockOutlined,
  SearchOutlined
} from '@ant-design/icons';
import { useAuth } from '../contexts/AuthContext';
import { changePassword, getApprovals } from '../api';

const { Header, Sider, Content } = AntLayout;

const menuItems = [
  { key: '/dashboard', icon: <HomeOutlined />, label: '控制台' },
  { key: '/articles', icon: <FileTextOutlined />, label: '内容管理' },
  { key: '/media', icon: <PictureOutlined />, label: '媒体库' },
  { key: '/approvals', icon: <CheckCircleOutlined />, label: '审批中心' },
  { key: '/users', icon: <TeamOutlined />, label: '人员管理', admin: true },
  { key: '/roles', icon: <SafetyOutlined />, label: '角色权限', superAdmin: true },
  { key: '/settings', icon: <SettingOutlined />, label: '系统设置', admin: true }
];

const breadcrumbMap = {
  dashboard: '控制台',
  articles: '内容管理',
  media: '媒体库',
  approvals: '审批中心',
  users: '人员管理',
  roles: '角色权限',
  settings: '系统设置',
  search: '全站搜索',
  new: '新建',
  edit: '编辑'
};

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, isAdmin, isSuperAdmin } = useAuth();
  const [pendingCount, setPendingCount] = useState(0);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    async function loadPending() {
      try {
        const data = await getApprovals({ tab: 'todo' });
        setPendingCount(data.pendingCount || 0);
      } catch (error) {
        setPendingCount(0);
      }
    }
    loadPending();
  }, [location.pathname]);

  const visibleMenu = useMemo(
    () =>
      menuItems
        .filter((item) => {
          if (item.superAdmin) return isSuperAdmin;
          if (item.admin) return isAdmin;
          return true;
        })
        .map((item) => {
          if (item.key === '/approvals' && pendingCount > 0) {
            return {
              ...item,
              label: (
                <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  审批中心
                  <Badge count={pendingCount} size="small" />
                </span>
              )
            };
          }
          return item;
        }),
    [isAdmin, isSuperAdmin, pendingCount]
  );

  const selectedKey = `/${location.pathname.split('/')[1] || 'dashboard'}`;
  const breadcrumbItems = location.pathname
    .split('/')
    .filter(Boolean)
    .map((segment) => ({ title: breadcrumbMap[segment] || segment }));

  const handlePassword = async () => {
    try {
      const values = await form.validateFields();
      setPasswordLoading(true);
      await changePassword(values);
      message.success('密码修改成功，请重新登录');
      setPasswordOpen(false);
      logout();
    } catch (error) {
      if (!error?.errorFields) message.error(error.message || '修改密码失败');
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleHeaderSearch = (keyword) => {
    const q = keyword.trim();
    if (!q) return navigate('/search');
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  const dropdownItems = {
    items: [
      { key: 'password', icon: <LockOutlined />, label: '修改密码', onClick: () => setPasswordOpen(true) },
      { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', onClick: logout }
    ]
  };

  return (
    <AntLayout style={{ minHeight: '100vh' }}>
      <Sider width={220} style={{ background: '#2D5A3D' }}>
        <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 600, fontSize: 16, borderBottom: '1px solid rgba(255,255,255,0.12)', padding: '0 12px', textAlign: 'center' }}>
          ☯ 青岛市道教协会
        </div>
        <Menu theme="dark" mode="inline" selectedKeys={[selectedKey]} items={visibleMenu} onClick={({ key }) => navigate(key)} style={{ background: '#2D5A3D', borderRight: 0 }} />
      </Sider>
      <AntLayout>
        <Header style={{ background: '#fff', padding: '0 24px', height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f0f0f0', gap: 16 }}>
          <Breadcrumb items={breadcrumbItems} style={{ minWidth: 160 }} />
          <Input.Search placeholder="搜索文章、用户..." allowClear onSearch={handleHeaderSearch} style={{ maxWidth: 360 }} />
          <Space>
            <Button icon={<SearchOutlined />} onClick={() => navigate('/search')} />
            <Dropdown menu={dropdownItems} placement="bottomRight">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <Avatar style={{ backgroundColor: '#2D5A3D' }} icon={<UserOutlined />} />
                <span>{user?.realName || user?.username}</span>
              </div>
            </Dropdown>
          </Space>
        </Header>
        <Content style={{ margin: 24, background: '#fff', padding: 24, minHeight: 360, borderRadius: 8 }}>
          <Outlet />
        </Content>
      </AntLayout>

      <Modal title="修改密码" open={passwordOpen} onCancel={() => setPasswordOpen(false)} onOk={handlePassword} confirmLoading={passwordLoading} destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item label="原密码" name="oldPassword" rules={[{ required: true, message: '请输入原密码' }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item label="新密码" name="newPassword" rules={[{ required: true, message: '请输入新密码' }]}>
            <Input.Password />
          </Form.Item>
        </Form>
      </Modal>

      <style>{`
        .ant-menu-dark .ant-menu-item-selected { background-color: #C9A96E !important; }
        .ant-menu-dark .ant-menu-item:hover { background-color: rgba(201, 169, 110, 0.35) !important; }
      `}</style>
    </AntLayout>
  );
}
