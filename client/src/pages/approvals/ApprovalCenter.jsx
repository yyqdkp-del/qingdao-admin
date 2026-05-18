import React, { useEffect, useState } from 'react';
import { Button, Card, Form, Input, Modal, Radio, Space, Tabs, Tag, message } from 'antd';
import { approveApproval, createApproval, getApprovals, rejectApproval } from '../../api';
import { useAuth } from '../../contexts/AuthContext';

const typeMap = {
  register: { color: 'blue', text: '注册' },
  permission: { color: 'orange', text: '权限' },
  content: { color: 'green', text: '内容' },
  other: { color: 'default', text: '其他' }
};

const statusMap = {
  pending: { color: 'orange', text: '待审批' },
  approved: { color: 'green', text: '已通过' },
  rejected: { color: 'red', text: '已驳回' }
};

export default function ApprovalCenter() {
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState(isAdmin ? 'todo' : 'mine');
  const [list, setList] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [current, setCurrent] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form] = Form.useForm();
  const [rejectForm] = Form.useForm();

  const load = async () => {
    setLoading(true);
    try {
      const data = await getApprovals({ tab });
      setList(data.list || []);
      setPendingCount(data.pendingCount || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [tab]);

  const handleApprove = async (id) => {
    await approveApproval(id);
    message.success('审批已通过');
    load();
  };

  const handleReject = async () => {
    const values = await rejectForm.validateFields();
    await rejectApproval(current.id, { rejectReason: values.rejectReason });
    message.success('已驳回');
    setRejectOpen(false);
    load();
  };

  const renderCard = (item, showActions = false) => (
    <Card key={item.id} style={{ marginBottom: 16 }} loading={loading}>
      <Space direction="vertical" style={{ width: '100%' }}>
        <Space>
          <Tag color={typeMap[item.type]?.color}>{typeMap[item.type]?.text}</Tag>
          <Tag color={statusMap[item.status]?.color}>{statusMap[item.status]?.text}</Tag>
        </Space>
        <div style={{ fontSize: 16, fontWeight: 600 }}>{item.title}</div>
        <div>申请人：{item.applicantName || item.applicantUsername} · {item.created_at}</div>
        <div style={{ color: '#666' }}>{item.description}</div>
        {showActions && item.status === 'pending' && (
          <Space>
            <Button onClick={() => Modal.info({ title: item.title, content: item.description })}>查看详情</Button>
            <Button type="primary" onClick={() => handleApprove(item.id)} style={{ background: '#2D5A3D' }}>
              通过
            </Button>
            <Button danger onClick={() => { setCurrent(item); setRejectOpen(true); }}>
              驳回
            </Button>
          </Space>
        )}
      </Space>
    </Card>
  );

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button type="primary" onClick={() => setCreateOpen(true)} style={{ background: '#2D5A3D' }}>
          发起审批
        </Button>
      </Space>

      <Tabs
        activeKey={tab}
        onChange={setTab}
        items={[
          ...(isAdmin ? [{ key: 'todo', label: `待我审批 ${pendingCount}` }] : []),
          { key: 'mine', label: '我发起的' },
          { key: 'all', label: '全部记录' }
        ]}
      />

      {list.map((item) => renderCard(item, tab === 'todo' && isAdmin))}

      <Modal title="发起审批" open={createOpen} onCancel={() => setCreateOpen(false)} onOk={async () => {
        const values = await form.validateFields();
        await createApproval(values);
        message.success('审批已提交');
        setCreateOpen(false);
        form.resetFields();
        load();
      }}>
        <Form form={form} layout="vertical">
          <Form.Item name="type" label="类型" rules={[{ required: true }]}>
            <Radio.Group>
              <Radio value="register">注册</Radio>
              <Radio value="permission">权限</Radio>
              <Radio value="content">内容</Radio>
              <Radio value="other">其他</Radio>
            </Radio.Group>
          </Form.Item>
          <Form.Item name="title" label="标题" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="驳回审批" open={rejectOpen} onCancel={() => setRejectOpen(false)} onOk={handleReject} destroyOnClose>
        <Form form={rejectForm} layout="vertical">
          <Form.Item name="quickReason">
            <Radio.Group
              onChange={(e) => rejectForm.setFieldValue('rejectReason', e.target.value)}
              options={[
                { value: '资料不完整', label: '资料不完整' },
                { value: '不符合条件', label: '不符合条件' },
                { value: '其他', label: '其他' }
              ]}
            />
          </Form.Item>
          <Form.Item name="rejectReason" label="驳回原因" rules={[{ required: true, message: '请填写驳回原因' }]}>
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
