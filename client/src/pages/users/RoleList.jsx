import React, { useEffect, useState } from 'react';
import { Button, Card, Col, List, Row, Switch, Typography, message } from 'antd';
import { getRoles, updateRole } from '../../api';

const { Title, Text } = Typography;

const permissionGroups = [
  {
    title: '内容管理',
    items: [
      { key: 'articles:view', label: '查看文章' },
      { key: 'articles:create', label: '新增文章' },
      { key: 'articles:edit', label: '编辑文章' },
      { key: 'articles:delete', label: '删除文章' },
      { key: 'articles:review', label: '审核文章' }
    ]
  },
  {
    title: '媒体库',
    items: [
      { key: 'media:upload', label: '上传文件' },
      { key: 'media:delete', label: '删除文件' }
    ]
  },
  {
    title: '用户管理',
    items: [
      { key: 'users:view', label: '查看用户' },
      { key: 'users:create', label: '新增用户' },
      { key: 'users:edit', label: '编辑用户' },
      { key: 'users:disable', label: '禁用用户' }
    ]
  },
  {
    title: '审批',
    items: [
      { key: 'approvals:create', label: '发起审批' },
      { key: 'approvals:review', label: '审核审批' }
    ]
  },
  {
    title: '系统设置',
    items: [
      { key: 'settings:view', label: '访问设置' },
      { key: 'settings:update', label: '修改设置' },
      { key: 'backups:trigger', label: '触发备份' }
    ]
  }
];

export default function RoleList() {
  const [roles, setRoles] = useState([]);
  const [selected, setSelected] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    const data = await getRoles();
    setRoles(data.list || []);
    if (!selected && data.list?.length) {
      setSelected(data.list[0]);
      setPermissions(data.list[0].permissions || []);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (selected) setPermissions(selected.permissions || []);
  }, [selected]);

  const togglePermission = (key, checked) => {
    setPermissions((prev) => (checked ? [...new Set([...prev, key])] : prev.filter((item) => item !== key)));
  };

  const save = async () => {
    if (!selected) return;
    setLoading(true);
    try {
      await updateRole(selected.id, {
        label: selected.label,
        description: selected.description,
        permissions
      });
      message.success('权限配置已保存');
      load();
    } finally {
      setLoading(false);
    }
  };

  const isSuperAdmin = selected?.name === 'super_admin';

  return (
    <Row gutter={16}>
      <Col xs={24} md={8}>
        <Card title="角色列表">
          <List
            dataSource={roles}
            renderItem={(item) => (
              <List.Item
                onClick={() => setSelected(item)}
                style={{
                  cursor: 'pointer',
                  background: selected?.id === item.id ? 'rgba(45,90,61,0.08)' : 'transparent',
                  borderRadius: 6,
                  padding: '8px 12px'
                }}
              >
                <List.Item.Meta title={item.label} description={item.description || item.name} />
              </List.Item>
            )}
          />
        </Card>
      </Col>
      <Col xs={24} md={16}>
        <Card
          title={selected ? `${selected.label} 权限配置` : '权限配置'}
          extra={
            <Button type="primary" onClick={save} loading={loading} disabled={isSuperAdmin} style={{ background: '#2D5A3D' }}>
              保存权限配置
            </Button>
          }
        >
          {isSuperAdmin && <Text type="secondary">超级管理员拥有全部权限，不可修改。</Text>}
          {permissionGroups.map((group) => (
            <div key={group.title} style={{ marginBottom: 24 }}>
              <Title level={5}>{group.title}</Title>
              {group.items.map((item) => (
                <div key={item.key} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                  <span>{item.label}</span>
                  <Switch
                    checked={permissions.includes(item.key) || permissions.includes('*')}
                    disabled={isSuperAdmin}
                    onChange={(checked) => togglePermission(item.key, checked)}
                  />
                </div>
              ))}
            </div>
          ))}
        </Card>
      </Col>
    </Row>
  );
}
