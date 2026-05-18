import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Card, Empty, Input, List, Space, Tag, Typography, message } from 'antd';
import { searchAll } from '../api';

const { Title, Text } = Typography;

const statusMap = {
  draft: { color: 'default', text: '草稿' },
  pending: { color: 'orange', text: '审核中' },
  published: { color: 'green', text: '已发布' },
  rejected: { color: 'red', text: '已驳回' },
  offline: { color: 'default', text: '已下架' }
};

export default function Search() {
  const navigate = useNavigate();
  const location = useLocation();
  const query = new URLSearchParams(location.search).get('q') || '';
  const [keyword, setKeyword] = useState(query);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState({ articles: [], users: [] });

  const runSearch = async (q) => {
    const value = q.trim();
    setKeyword(value);
    if (value.length < 2) {
      setResult({ articles: [], users: [] });
      return;
    }
    setLoading(true);
    try {
      const data = await searchAll({ q: value });
      setResult(data);
    } catch (error) {
      message.error(error.message || '搜索失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSearch(query);
  }, [query]);

  const handleSearch = (value) => {
    const q = value.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  const hasResult = result.articles.length > 0 || result.users.length > 0;

  return (
    <div>
      <Title level={3}>全站搜索</Title>
      <Input.Search
        size="large"
        allowClear
        value={keyword}
        placeholder="搜索文章、用户..."
        onChange={(e) => setKeyword(e.target.value)}
        onSearch={handleSearch}
        style={{ maxWidth: 720, marginBottom: 24 }}
      />
      {keyword && keyword.length < 2 && <Empty description="请输入至少2个字再搜索" />}
      {keyword.length >= 2 && !hasResult && !loading && <Empty description="暂无匹配结果" />}
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        {result.articles.length > 0 && (
          <Card title={`文章（${result.articles.length}）`} loading={loading}>
            <List
              dataSource={result.articles}
              renderItem={(item) => (
                <List.Item onClick={() => navigate(`/articles/${item.id}/edit`)} style={{ cursor: 'pointer' }}>
                  <List.Item.Meta
                    title={item.title}
                    description={
                      <Space>
                        <Text>{item.category}</Text>
                        <Tag color={statusMap[item.status]?.color}>{statusMap[item.status]?.text || item.status}</Tag>
                        <Text type="secondary">{item.publishedAt || '-'}</Text>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>
        )}
        {result.users.length > 0 && (
          <Card title={`用户（${result.users.length}）`} loading={loading}>
            <List
              dataSource={result.users}
              renderItem={(item) => (
                <List.Item onClick={() => navigate('/users')} style={{ cursor: 'pointer' }}>
                  <List.Item.Meta
                    title={`${item.username} / ${item.realName}`}
                    description={<Tag color="processing">{item.roleLabel || item.roleName}</Tag>}
                  />
                </List.Item>
              )}
            />
          </Card>
        )}
      </Space>
    </div>
  );
}
