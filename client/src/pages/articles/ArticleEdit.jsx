import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Col, Empty, Form, Image, Input, List, Modal, Row, Select, Space, Spin, message } from 'antd';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { createArticle, getArticle, getMedia, updateArticle } from '../../api';
import { useAuth } from '../../contexts/AuthContext';

const categories = ['协会动态', '宗教活动', '文化交流', '公益慈善', '通知公告'];

export default function ArticleEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const isNew = !id || id === 'new';
  const [form] = Form.useForm();
  const quillRef = useRef(null);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [images, setImages] = useState([]);

  const loadImages = async () => {
    setMediaLoading(true);
    try {
      const media = await getMedia({ fileType: 'image', pageSize: 100 });
      setImages(media.list || []);
    } finally {
      setMediaLoading(false);
    }
  };

  useEffect(() => {
    async function load() {
      try {
        await loadImages();
        if (!isNew) {
          const data = await getArticle(id);
          const article = data.article;
          form.setFieldsValue({
            title: article.title,
            summary: article.summary,
            category: article.category,
            cover: article.cover,
            status: article.status
          });
          setContent(article.content || '');
        }
      } catch (error) {
        message.error(error.message || '加载文章失败');
      }
    }
    load();
  }, [id, isNew, form]);

  const openImagePicker = async () => {
    setImageModalOpen(true);
    await loadImages();
  };

  const insertImage = (url) => {
    const editor = quillRef.current?.getEditor();
    if (!editor) return;
    const range = editor.getSelection(true);
    editor.insertEmbed(range?.index || editor.getLength(), 'image', url);
    editor.setSelection((range?.index || editor.getLength()) + 1);
    setImageModalOpen(false);
  };

  const modules = useMemo(
    () => ({
      toolbar: {
        container: [
          [{ header: [1, 2, 3, false] }],
          ['bold', 'italic'],
          [{ list: 'ordered' }, { list: 'bullet' }],
          ['link', 'image'],
          ['clean']
        ],
        handlers: {
          image: openImagePicker
        }
      }
    }),
    []
  );

  const formats = ['header', 'bold', 'italic', 'list', 'bullet', 'link', 'image'];

  const save = async (status) => {
    setLoading(true);
    try {
      const values = await form.validateFields();
      const html = content || '';
      const payload = {
        ...values,
        content: html,
        summary: values.summary || html.replace(/<[^>]+>/g, '').slice(0, 100),
        status
      };
      if (isNew) {
        await createArticle(payload);
        message.success('文章已保存');
      } else {
        await updateArticle(id, payload);
        message.success('文章已更新');
      }
      navigate('/articles');
    } catch (error) {
      if (error?.errorFields) return;
      message.error(error.message || '保存文章失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Row gutter={16}>
        <Col xs={24} lg={17}>
          <Form form={form} layout="vertical" initialValues={{ category: '协会动态', status: 'draft' }}>
            <Form.Item name="title" rules={[{ required: true, message: '请输入文章标题' }]}>
              <Input size="large" placeholder="请输入文章标题" />
            </Form.Item>
          </Form>
          <ReactQuill
            ref={quillRef}
            theme="snow"
            value={content}
            onChange={setContent}
            modules={modules}
            formats={formats}
            style={{ minHeight: 400, marginBottom: 56 }}
          />
          <style>{`.ql-container { min-height: 400px; font-size: 15px; }`}</style>
        </Col>
        <Col xs={24} lg={7}>
          <Card title="发布设置" style={{ marginBottom: 16 }}>
            <Form form={form} layout="vertical">
              <Form.Item name="status" label="状态">
                <Select
                  options={
                    isAdmin
                      ? [
                          { value: 'draft', label: '草稿保存' },
                          { value: 'pending', label: '提交审核' },
                          { value: 'published', label: '直接发布' }
                        ]
                      : [
                          { value: 'draft', label: '草稿保存' },
                          { value: 'pending', label: '提交审核' }
                        ]
                  }
                />
              </Form.Item>
            </Form>
          </Card>
          <Card title="基本信息">
            <Form form={form} layout="vertical">
              <Form.Item name="category" label="分类">
                <Select options={categories.map((item) => ({ value: item, label: item }))} />
              </Form.Item>
              <Form.Item name="summary" label="摘要">
                <Input.TextArea rows={3} placeholder="可自动截取前100字" />
              </Form.Item>
              <Form.Item name="cover" label="封面图">
                <Select
                  allowClear
                  placeholder="从媒体库选择"
                  options={images.map((item) => ({ value: item.url, label: item.originalName || item.original_name }))}
                />
              </Form.Item>
            </Form>
          </Card>
        </Col>
      </Row>

      <div
        style={{
          position: 'fixed',
          left: 244,
          right: 24,
          bottom: 0,
          background: '#fff',
          borderTop: '1px solid #f0f0f0',
          padding: '12px 24px',
          zIndex: 10
        }}
      >
        <Space>
          <Button onClick={() => navigate('/articles')}>取消</Button>
          <Button onClick={() => save('draft')} loading={loading}>
            保存草稿
          </Button>
          <Button type="primary" loading={loading} onClick={() => save(form.getFieldValue('status') || 'pending')} style={{ background: '#2D5A3D' }}>
            提交/发布
          </Button>
        </Space>
      </div>

      <Modal title="从媒体库插入图片" open={imageModalOpen} onCancel={() => setImageModalOpen(false)} footer={null} width={720} destroyOnClose>
        <Spin spinning={mediaLoading}>
          {images.length ? (
            <List
              grid={{ gutter: 16, xs: 1, sm: 2, md: 3 }}
              dataSource={images}
              renderItem={(item) => (
                <List.Item>
                  <Card hoverable onClick={() => insertImage(item.url)} cover={<Image preview={false} src={item.url} alt={item.originalName || item.original_name} style={{ height: 120, objectFit: 'cover' }} />}>
                    <Card.Meta title={item.originalName || item.original_name} description="点击插入正文" />
                  </Card>
                </List.Item>
              )}
            />
          ) : (
            <Empty description="媒体库暂无图片，请先上传图片" />
          )}
        </Spin>
      </Modal>
    </div>
  );
}
