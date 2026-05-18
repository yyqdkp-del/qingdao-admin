import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { AuthProvider } from './contexts/AuthContext';
import PrivateRoute from './components/PrivateRoute';
import Layout from './components/Layout';
import FeedbackBridge from './components/FeedbackBridge';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ArticleList from './pages/articles/ArticleList';
import ArticleEdit from './pages/articles/ArticleEdit';
import MediaLibrary from './pages/media/MediaLibrary';
import ApprovalCenter from './pages/approvals/ApprovalCenter';
import UserList from './pages/users/UserList';
import RoleList from './pages/users/RoleList';
import Settings from './pages/settings/Settings';
import Search from './pages/Search';

export default function App() {
  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          colorPrimary: '#2D5A3D',
          colorLink: '#2D5A3D',
          borderRadius: 6,
          fontFamily: "'Noto Serif SC', serif"
        }
      }}
    >
      <AntdApp>
        <FeedbackBridge />
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/"
              element={
                <PrivateRoute>
                  <Layout />
                </PrivateRoute>
              }
            >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="search" element={<Search />} />
              <Route path="articles" element={<ArticleList />} />
              <Route path="articles/new" element={<ArticleEdit />} />
              <Route path="articles/:id/edit" element={<ArticleEdit />} />
              <Route path="media" element={<MediaLibrary />} />
              <Route path="approvals" element={<ApprovalCenter />} />
              <Route path="users" element={<PrivateRoute adminOnly><UserList /></PrivateRoute>} />
              <Route path="roles" element={<PrivateRoute superAdminOnly><RoleList /></PrivateRoute>} />
              <Route path="settings" element={<PrivateRoute adminOnly><Settings /></PrivateRoute>} />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>
  );
}
