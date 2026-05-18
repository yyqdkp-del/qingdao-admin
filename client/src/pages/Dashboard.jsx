import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Col, Row, Statistic, Button, List, Progress, Space, Typography } from 'antd';
import { getDashboard } from '../api';
import { useAuth } from '../contexts/AuthContext';

const { Title, Text } = Typography;

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return '早上好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ stats: {}, latestLogs: [], categoryStats: [] });

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const result = await getDashboard();
        setData(result);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const today = new Date().toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const totalArticles = data.categoryStats.reduce((sum, item) => sum + item.count, 0) || 1;

  return (
    <div>
      <Title level={4}>
        {getGreeting()}，{user?.realName || user?.username}，今天是 {today}
      </Title>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading}>
            <Statistic title="待审批" value={data.stats.pendingApprovals || 0} valueStyle={{ color: '#fa8c16' }} />
            <Button type="link" style={{ paddingLeft: 0 }} onClick={() => navigate('/approvals')}>
              去处理
            </Button>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading}>
            <Statistic title="今日发布" value={data.stats.todayPublished || 0} valueStyle={{ color: '#52c41a' }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading}>
            <Statistic title="活跃成员" value={data.stats.activeMembers || 0} valueStyle={{ color: '#1677ff' }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading}>
            <Statistic title="媒体文件" value={data.stats.mediaFiles || 0} valueStyle={{ color: '#722ed1' }} />
          </Card>
        </Col>
      </Row>

      <Space style={{ marginTop: 16 }}>
        <Button type="primary" onClick={() => navigate('/articles/new')} style={{ background: '#2D5A3D' }}>
          + 写文章
        </Button>
        <Button onClick={() => navigate('/media')}>+ 上传文件</Button>
        <Button onClick={() => navigate('/approvals')}>+ 发起审批</Button>
      </Space>

      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col xs={24} lg={14}>
          <Card title="最新动态" loading={loading}>
            <List
              dataSource={data.latestLogs}
              renderItem={(item) => (
                <List.Item>
                  <List.Item.Meta
                    title={`${item.username} ${item.action}`}
                    description={`${item.module} · ${item.detail} · ${item.created_at}`}
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title="文章分类统计" loading={loading}>
            {data.categoryStats.map((item) => (
              <div key={item.category} style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text>{item.category}</Text>
                  <Text>{item.count}</Text>
                </div>
                <Progress percent={Math.round((item.count / totalArticles) * 100)} strokeColor="#2D5A3D" showInfo={false} />
              </div>
            ))}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
