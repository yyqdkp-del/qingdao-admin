import React, { useEffect, useState } from 'react';
import { Button, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag, message } from 'antd';
import { createUser, getRoles, getUsers, updateUser } from '../../api';

const statusMap = {
  pending: { color: 'orange', text: '待审批' },
  active: { color: 'green', text: '正常' },
  disabled: { color: 'red', text: '已禁用' }
};

export default function UserList() {
  const [loading, setLoading] = useState(false);
  const [roles, setRoles] = useState([]);
  const [data, setData] = useState({ list: [], total: 0, page: 1, pageSize: 10 });
  const [filters, setFilters] = useState({ status: '', role: '', keyword: '', page: 1, pageSize: 10 });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form] = Form.useForm();

  const load = async () => {
    setLoading(true);
    try {
      const [users, roleData] = await Promise.all([getUsers(filters), getRoles()]);
      setData(users);
      setRoles(roleData.list || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filters]);

  const openModal = (record) => {
    setEditing(record || null);
    setOpen(true);
    if (record) {
      form.setFieldsValue({
        username: record.username,
        realName: record.realName,
        email: record.email,
        phone: record.phone,
        roleId: record.roleId,
        status: record.status
      });
    } else {
      form.resetFields();
    }
  };

  const handleSubmit = async () => {
    const values = await form.validateFields();
    if (editing) {
      await updateUser(editing.id, values);
      message.success('用户已更新');
    } else {
      await createUser(values);
      message.success('用户已创建');
    }
    setOpen(false);
    load();
  };

  const columns = [
    { title: '用户名', dataIndex: 'username' },
    { title: '真实姓名', dataIndex: 'realName' },
    { title: '邮箱', dataIndex: 'email' },
    {
      title: '角色',
      dataIndex: 'roleLabel',
      render: (text) => <Tag color="processing">{text}</Tag>
    },
    {
      title: '状态',
      dataIndex: 'status',
      render: (status) => <Tag color={statusMap[status]?.color}>{statusMap[status]?.text}</Tag>
    },
    { title: '最后登录', dataIndex: 'lastLogin' },
    {
      title: '操作',
      render: (_, record) => (
        <Space>
          <Button type="link" onClick={() => openModal(record)}>编辑</Button>
          <Button
            type="link"
            onClick={() => {
              Modal.confirm({
                title: '重置密码',
                content: '是否将密码重置为 Reset@123456 ？',
                onOk: async () => {
                  await updateUser(record.id, { ...record, password: 'Reset@123456' });
                  message.success('密码已重置');
                }
              });
            }}
          >
            重置密码
          </Button>
          <Popconfirm
            title={`确认${record.status === 'disabled' ? '启用' : '禁用'}该用户？`}
            onConfirm={async () => {
              await updateUser(record.id, {
                realName: record.realName,
                email: record.email,
                phone: record.phone,
                roleId: record.roleId,
                status: record.status === 'disabled' ? 'active' : 'disabled'
              });
              message.success('状态已更新');
              load();
            }}
          >
            <Button type="link">{record.status === 'disabled' ? '启用' : '禁用'}</Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  return (
    <div>
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search placeholder="搜索用户" allowClear onSearch={(keyword) => setFilters((prev) => ({ ...prev, keyword, page: 1 }))} />
        <Select
          placeholder="状态"
          allowClear
          style={{ width: 140 }}
          onChange={(status) => setFilters((prev) => ({ ...prev, status: status || '', page: 1 }))}
          options={[
            { value: '', label: '全部状态' },
            { value: 'pending', label: '待审批' },
            { value: 'active', label: '正常' },
            { value: 'disabled', label: '已禁用' }
          ]}
        />
        <Select
          placeholder="角色"
          allowClear
          style={{ width: 160 }}
          onChange={(role) => setFilters((prev) => ({ ...prev, role: role || '', page: 1 }))}
          options={[{ value: '', label: '全部角色' }, ...roles.map((item) => ({ value: item.name, label: item.label }))]}
        />
        <Button type="primary" onClick={() => openModal()} style={{ background: '#2D5A3D' }}>
          + 新增用户
        </Button>
      </Space>

      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={data.list}
        pagination={{
          current: data.page,
          pageSize: data.pageSize,
          total: data.total,
          showTotal: (total) => `共 ${total} 条`,
          onChange: (page, pageSize) => setFilters((prev) => ({ ...prev, page, pageSize }))
        }}
      />

      <Modal title={editing ? '编辑用户' : '新增用户'} open={open} onCancel={() => setOpen(false)} onOk={handleSubmit} destroyOnClose>
        <Form form={form} layout="vertical">
          {!editing && (
            <>
              <Form.Item label="用户名" name="username" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item label="初始密码" name="password" rules={[{ required: true }]}>
                <Input.Password />
              </Form.Item>
            </>
          )}
          <Form.Item label="真实姓名" name="realName" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item label="邮箱" name="email" rules={[{ required: true, type: 'email' }]}>
            <Input />
          </Form.Item>
          <Form.Item label="电话" name="phone">
            <Input />
          </Form.Item>
          <Form.Item label="角色" name="roleId" rules={[{ required: true }]}>
            <Select options={roles.map((item) => ({ value: item.id, label: item.label }))} />
          </Form.Item>
          <Form.Item label="状态" name="status" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'pending', label: '待审批' },
                { value: 'active', label: '正常' },
                { value: 'disabled', label: '已禁用' }
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
