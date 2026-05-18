import React from 'react';
import { Navigate } from 'react-router-dom';
import { Result, Spin } from 'antd';
import { useAuth } from '../contexts/AuthContext';

export default function PrivateRoute({ children, adminOnly = false, superAdminOnly = false }) {
  const { user, loading, isAdmin, isSuperAdmin } = useAuth();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (superAdminOnly && !isSuperAdmin) {
    return <Result status="403" title="403" subTitle="抱歉，您没有访问该页面的权限。" />;
  }

  if (adminOnly && !isAdmin) {
    return <Result status="403" title="403" subTitle="抱歉，您没有访问该页面的权限。" />;
  }

  return children;
}
