import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Select, Space, Table, Tag, Popconfirm, message } from 'antd';
import { deleteArticle, getArticles, updateArticleStatus } from '../../api';
import { useAuth } from '../../contexts/AuthContext';

const statusMap = {
  draft: { color: 'default', text: '草稿' },
  pending: { color: 'orange', text: '审核中' },
  published: { color: 'green', text: '已发布' },
  rejected: { color: 'red', text: '已驳回' },
  offline: { color: 'default', text: '已下架' }
};

const categories = ['协会动态', '宗教活动', '文化交流', '公益慈善', '通知公告'];

export default function ArticleList() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({ list: [], total: 0, page: 1, pageSize: 10 });
  const [filters, setFilters] = useState({ status: '', category: '', keyword: '', page: 1, pageSize: 10 });

  const load = async () => {
    setLoading(true);
    try {
      const result = await getArticles(filters);
      setData(result);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filters]);

  const handleStatus = async (id, status) => {
    await updateArticleStatus(id, { status });
    message.success('状态已更新');
    load();
  };

  const columns = [
    {
      title: '标题',
      dataIndex: 'title',
      render: (text, record) => (
        <Button type="link" onClick={() => navigate(`/articles/${record.id}/edit`)}>
          {text}
        </Button>
      )
    },
    { title: '分类', dataIndex: 'category', width: 120 },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (status) => <Tag color={statusMap[status]?.color}>{statusMap[status]?.text}</Tag>
    },
    { title: '作者', dataIndex: 'authorName', width: 120 },
    { title: '发布时间', dataIndex: 'published_at', width: 180 },
    { title: '浏览量', dataIndex: 'view_count', width: 90 },
    {
      title: '操作',
      width: 280,
      render: (_, record) => (
        <Space wrap>
          <Button type="link" onClick={() => navigate(`/articles/${record.id}/edit`)}>
            编辑
          </Button>
          <Button type="link" onClick={() => window.open(`/articles/${record.id}/edit`, '_blank')}>
            预览
          </Button>
          {isAdmin && record.status !== 'published' && (
            <Button type="link" onClick={() => handleStatus(record.id, 'published')}>
              发布
            </Button>
          )}
          {isAdmin && record.status === 'published' && (
            <Button type="link" onClick={() => handleStatus(record.id, 'offline')}>
              下架
            </Button>
          )}
          {isAdmin && (
            <Button type="link" danger onClick={() => handleStatus(record.id, 'rejected')}>
              驳回
            </Button>
          )}
          <Popconfirm title="确认删除该文章？" onConfirm={async () => {
            await deleteArticle(record.id);
            message.success('删除成功');
            load();
          }}>
            <Button type="link" danger>
              删除
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  return (
    <div>
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search
          placeholder="搜索标题或摘要"
          allowClear
          onSearch={(keyword) => setFilters((prev) => ({ ...prev, keyword, page: 1 }))}
          style={{ width: 240 }}
        />
        <Select
          placeholder="状态"
          allowClear
          style={{ width: 140 }}
          onChange={(status) => setFilters((prev) => ({ ...prev, status: status || '', page: 1 }))}
          options={[
            { value: '', label: '全部状态' },
            { value: 'draft', label: '草稿' },
            { value: 'pending', label: '审核中' },
            { value: 'published', label: '已发布' },
            { value: 'rejected', label: '已驳回' }
          ]}
        />
        <Select
          placeholder="分类"
          allowClear
          style={{ width: 140 }}
          onChange={(category) => setFilters((prev) => ({ ...prev, category: category || '', page: 1 }))}
          options={[{ value: '', label: '全部分类' }, ...categories.map((item) => ({ value: item, label: item }))]}
        />
        <Button type="primary" onClick={() => navigate('/articles/new')} style={{ background: '#2D5A3D' }}>
          + 写文章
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
    </div>
  );
}
