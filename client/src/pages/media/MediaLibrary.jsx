import React, { useEffect, useMemo, useState } from 'react';
import { Button, Card, Col, Drawer, Empty, Input, List, Modal, Progress, Row, Select, Space, Tabs, Upload, message, Popconfirm } from 'antd';
import { FileOutlined, InboxOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { deleteMedia, getMedia, uploadMedia } from '../../api';

const { Dragger } = Upload;

function formatSize(size) {
  if (!size) return '-';
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(2)} MB`;
  return `${(size / 1024).toFixed(1)} KB`;
}

function getOriginalName(item) {
  return item.originalName || item.original_name || item.filename;
}

function getFileType(item) {
  return item.fileType || item.file_type;
}

function getCreatedAt(item) {
  return item.createdAt || item.created_at;
}

export default function MediaLibrary() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({ list: [], total: 0, page: 1, pageSize: 20, folders: [] });
  const [filters, setFilters] = useState({ fileType: '', keyword: '', folder: '', page: 1, pageSize: 20 });
  const [uploadOpen, setUploadOpen] = useState(false);
  const [folder, setFolder] = useState('未分类');
  const [uploading, setUploading] = useState({});
  const [selected, setSelected] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const result = await getMedia(filters);
      setData(result);
    } catch (error) {
      message.error(error.message || '加载媒体库失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filters]);

  const uploadProps = useMemo(
    () => ({
      name: 'file',
      multiple: true,
      showUploadList: false,
      customRequest: async ({ file, onProgress, onSuccess, onError }) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('folder', folder);
        setUploading((prev) => ({ ...prev, [file.uid]: { name: file.name, percent: 0 } }));
        try {
          await uploadMedia(formData, (event) => {
            const percent = event.total ? Math.round((event.loaded / event.total) * 100) : 0;
            setUploading((prev) => ({ ...prev, [file.uid]: { name: file.name, percent } }));
            onProgress?.({ percent });
          });
          setUploading((prev) => ({ ...prev, [file.uid]: { name: file.name, percent: 100 } }));
          onSuccess?.();
          message.success(`${file.name} 上传成功`);
          await load();
          setTimeout(() => {
            setUploading((prev) => {
              const next = { ...prev };
              delete next[file.uid];
              return next;
            });
          }, 800);
        } catch (error) {
          onError?.(error);
          message.error(error.message || `${file.name} 上传失败`);
        }
      }
    }),
    [folder, filters]
  );

  const copyLink = async (url) => {
    await navigator.clipboard.writeText(url);
    message.success('链接已复制');
  };

  const handleDelete = async (id) => {
    try {
      await deleteMedia(id);
      message.success('删除成功');
      await load();
      if (selected?.id === id) setSelected(null);
    } catch (error) {
      message.error(error.message || '删除失败');
    }
  };

  const imageList = data.list.filter((item) => getFileType(item) === 'image');
  const otherList = data.list.filter((item) => getFileType(item) !== 'image');
  const uploads = Object.values(uploading);

  return (
    <div>
      <Space style={{ marginBottom: 16 }} wrap>
        <Tabs
          activeKey={filters.fileType || 'all'}
          onChange={(key) => setFilters((prev) => ({ ...prev, fileType: key === 'all' ? '' : key, page: 1 }))}
          items={[
            { key: 'all', label: '全部' },
            { key: 'image', label: '图片' },
            { key: 'video', label: '视频' },
            { key: 'document', label: '文档' }
          ]}
        />
        <Input.Search
          placeholder="搜索文件名"
          allowClear
          onSearch={(keyword) => setFilters((prev) => ({ ...prev, keyword, page: 1 }))}
          style={{ width: 220 }}
        />
        <Button type="primary" onClick={() => setUploadOpen(true)} style={{ background: '#2D5A3D' }}>
          上传文件
        </Button>
      </Space>

      {!loading && data.list.length === 0 && <Empty description="暂无媒体文件，请点击上传文件" />}

      {(!filters.fileType || filters.fileType === 'image') && imageList.length > 0 && (
        <Row gutter={[16, 16]}>
          {imageList.map((item) => (
            <Col key={item.id} xs={12} sm={8} md={6} lg={4}>
              <Card
                hoverable
                cover={<img alt={getOriginalName(item)} src={item.url} style={{ height: 120, objectFit: 'cover' }} />}
                onClick={() => setSelected(item)}
              >
                <Card.Meta title={getOriginalName(item)} description={formatSize(item.size)} />
                <Space style={{ marginTop: 8 }}>
                  <Button size="small" onClick={(e) => { e.stopPropagation(); copyLink(item.url); }}>复制链接</Button>
                  <Popconfirm title="确认删除？" onConfirm={(e) => { e?.stopPropagation?.(); handleDelete(item.id); }}>
                    <Button size="small" danger onClick={(e) => e.stopPropagation()}>删除</Button>
                  </Popconfirm>
                </Space>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {otherList.length > 0 && (
        <List
          style={{ marginTop: 24 }}
          loading={loading}
          dataSource={otherList}
          renderItem={(item) => (
            <List.Item
              actions={[
                <Button key="copy" type="link" onClick={() => copyLink(item.url)}>复制链接</Button>,
                <Popconfirm key="delete" title="确认删除？" onConfirm={() => handleDelete(item.id)}>
                  <Button type="link" danger>删除</Button>
                </Popconfirm>
              ]}
            >
              <List.Item.Meta
                avatar={getFileType(item) === 'video' ? <PlayCircleOutlined style={{ fontSize: 26, color: '#722ed1' }} /> : <FileOutlined style={{ fontSize: 26, color: '#1677ff' }} />}
                title={getOriginalName(item)}
                description={`${formatSize(item.size)} · ${getCreatedAt(item)}`}
              />
            </List.Item>
          )}
        />
      )}

      <Modal title="上传文件" open={uploadOpen} onCancel={() => setUploadOpen(false)} footer={null} width={620} destroyOnClose>
        <Select
          style={{ width: '100%', marginBottom: 16 }}
          value={folder}
          onChange={setFolder}
          options={[...(data.folders || []).map((item) => ({ value: item, label: item })), { value: '未分类', label: '未分类' }]}
        />
        <Dragger {...uploadProps}>
          <p className="ant-upload-drag-icon"><InboxOutlined /></p>
          <p className="ant-upload-text">点击或拖拽文件到此区域上传，可多选</p>
          <p className="ant-upload-hint">图片(JPG/PNG ≤10MB) / 视频(MP4 ≤500MB) / 文档(PDF/Word ≤50MB)</p>
        </Dragger>
        {uploads.map((item) => (
          <div key={item.name} style={{ marginTop: 12 }}>
            <div style={{ marginBottom: 4 }}>{item.name}</div>
            <Progress percent={item.percent} size="small" />
          </div>
        ))}
      </Modal>

      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title="文件详情"
        width={420}
        footer={selected ? <Button type="primary" onClick={() => copyLink(selected.url)} style={{ background: '#2D5A3D' }}>复制链接</Button> : null}
      >
        {selected && (
          <div>
            {getFileType(selected) === 'image' && <img src={selected.url} alt={getOriginalName(selected)} style={{ width: '100%', marginBottom: 16, borderRadius: 6 }} />}
            <p>文件名：{getOriginalName(selected)}</p>
            <p>大小：{formatSize(selected.size)}</p>
            <p>上传时间：{getCreatedAt(selected)}</p>
            <p style={{ wordBreak: 'break-all' }}>URL：{selected.url}</p>
          </div>
        )}
      </Drawer>
    </div>
  );
}
