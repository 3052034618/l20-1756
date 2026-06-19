import React, { useEffect, useState } from 'react';
import {
  Table,
  Tag,
  Space,
  Button,
  Select,
  Form,
  Input,
  Modal,
  Empty,
  Typography,
  Alert,
  Badge,
  message,
  DatePicker,
  Tooltip,
} from 'antd';
import {
  FileTextOutlined,
  PlusOutlined,
  CopyOutlined,
  UserOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  GiftOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { User, Order, Book, WorkOrder } from '../../shared/types';

const { Text, Paragraph } = Typography;
const { TextArea } = Input;

interface Props {
  currentUser: User | null;
  currentOrder: Order | null;
  currentBook: Book | null;
  operator: string;
  onUserSelected: (user: User) => void;
  onGoToCompensation: (order?: Order, book?: Book) => void;
}

const typeMap: Record<string, { text: string; color: string }> = {
  cant_read: { text: '我买了但看不了', color: 'red' },
  child_mispurchase: { text: '孩子误购', color: 'orange' },
  wrong_price: { text: '章节价格不对', color: 'purple' },
  other: { text: '其他问题', color: 'default' },
};

const statusMap: Record<string, { text: string; color: string; icon: React.ReactNode }> = {
  pending: { text: '待处理', color: 'default', icon: <ClockCircleOutlined /> },
  processing: { text: '处理中', color: 'processing', icon: <ExclamationCircleOutlined /> },
  resolved: { text: '已解决', color: 'success', icon: <CheckCircleOutlined /> },
  closed: { text: '已关闭', color: 'default', icon: <CheckCircleOutlined /> },
};

const priorityMap: Record<string, { text: string; color: string }> = {
  low: { text: '低', color: 'default' },
  medium: { text: '中', color: 'orange' },
  high: { text: '高', color: 'red' },
};

const WorkOrderPanel: React.FC<Props> = ({
  currentUser,
  currentOrder,
  currentBook,
  operator,
  onUserSelected,
  onGoToCompensation,
}) => {
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [filterStatus, setFilterStatus] = useState<string | undefined>();
  const [filterType, setFilterType] = useState<string | undefined>();
  const [createVisible, setCreateVisible] = useState(false);
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedWo, setSelectedWo] = useState<WorkOrder | null>(null);
  const [createForm] = Form.useForm();

  const loadWorkOrders = async () => {
    const filters: { status?: string; type?: string; userId?: string } = {};
    if (filterStatus) filters.status = filterStatus;
    if (filterType) filters.type = filterType;
    if (currentUser) filters.userId = currentUser.id;
    const data = await window.api.getWorkOrders(filters);
    setWorkOrders(data);
  };

  useEffect(() => {
    loadWorkOrders();
  }, [filterStatus, filterType, currentUser]);

  const handleCreate = async (values: any) => {
    if (!currentUser) {
      message.warning('请先搜索并选择用户');
      return;
    }
    await window.api.createWorkOrder({
      type: values.type,
      priority: values.priority || 'medium',
      userId: currentUser.id,
      orderId: values.orderId || currentOrder?.id,
      bookId: currentBook?.id,
      chapterNo: currentOrder?.chapterNo,
      description: values.description,
      handler: values.handler || operator,
      feedbackTemplate: values.feedbackTemplate,
    });
    message.success('工单已创建');
    setCreateVisible(false);
    createForm.resetFields();
    loadWorkOrders();
  };

  const [resolveFeedback, setResolveFeedback] = useState('');

  const handleUpdateStatus = async (wo: WorkOrder, status: WorkOrder['status'], feedback?: string) => {
    const updateParams: any = {
      id: wo.id,
      status,
      handler: operator,
    };
    if (feedback) {
      updateParams.feedbackTemplate = feedback;
    }
    const updated = await window.api.updateWorkOrder(updateParams);
    message.success(`工单已更新为「${statusMap[status].text}」`);
    loadWorkOrders();
    if (selectedWo?.id === wo.id && updated) {
      setSelectedWo(updated);
    }
  };

  const copyToClipboard = (text: string) => {
    if (!text || !text.trim()) {
      message.warning('话术内容为空，无法复制');
      return;
    }
    navigator.clipboard.writeText(text).then(
      () => message.success('话术已复制'),
      () => message.error('复制失败')
    );
  };

  const columns: ColumnsType<WorkOrder> = [
    {
      title: '工单号',
      dataIndex: 'id',
      key: 'id',
      width: 140,
      render: (v) => <Text code>{v}</Text>,
    },
    {
      title: '问题类型',
      dataIndex: 'type',
      key: 'type',
      width: 130,
      render: (v) => {
        const m = typeMap[v];
        return <Tag color={m.color}>{m.text}</Tag>;
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (v) => {
        const m = statusMap[v];
        return <Tag color={m.color} icon={m.icon}>{m.text}</Tag>;
      },
    },
    {
      title: '优先级',
      dataIndex: 'priority',
      key: 'priority',
      width: 70,
      align: 'center',
      render: (v) => {
        const m = priorityMap[v];
        return <Tag color={m.color}>{m.text}</Tag>;
      },
    },
    {
      title: '用户',
      dataIndex: 'userName',
      key: 'userName',
      width: 120,
      render: (v, r) => v || r.userId,
    },
    {
      title: '作品/章节',
      key: 'book',
      width: 160,
      ellipsis: true,
      render: (_, r) => {
        if (!r.bookTitle) return '-';
        return `${r.bookTitle}${r.chapterNo ? ` 第${r.chapterNo}章` : ''}`;
      },
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      width: 200,
    },
    {
      title: '处理人',
      dataIndex: 'handler',
      key: 'handler',
      width: 90,
      render: (v) => v || <Text type="secondary">未分配</Text>,
    },
    {
      title: '创建时间',
      dataIndex: 'createTime',
      key: 'createTime',
      width: 160,
    },
    {
      title: '操作',
      key: 'action',
      width: 160,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => { setSelectedWo(record); setDetailVisible(true); }}>
            详情
          </Button>
          {record.status === 'pending' && (
            <Button type="link" size="small" onClick={() => handleUpdateStatus(record, 'processing')}>
              开始处理
            </Button>
          )}
          {record.status === 'processing' && (
            <Button type="link" size="small" onClick={() => handleUpdateStatus(record, 'resolved')}>
              标记解决
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="page-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div className="page-title" style={{ marginBottom: 0 }}>售后工单面板</div>
          <Space>
            <Select
              placeholder="问题类型"
              allowClear
              style={{ width: 150 }}
              value={filterType}
              onChange={setFilterType}
              options={Object.entries(typeMap).map(([k, v]) => ({ value: k, label: v.text }))}
            />
            <Select
              placeholder="状态"
              allowClear
              style={{ width: 120 }}
              value={filterStatus}
              onChange={setFilterStatus}
              options={Object.entries(statusMap).map(([k, v]) => ({ value: k, label: v.text }))}
            />
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateVisible(true)}>
              新建工单
            </Button>
          </Space>
        </div>

        {currentUser && (
          <Alert
            style={{ marginBottom: 16 }}
            type="info"
            showIcon
            message={`当前已筛选用户「${currentUser.nickname}」的工单，清除筛选可查看全部`}
          />
        )}

        {workOrders.length > 0 ? (
          <Table
            columns={columns}
            dataSource={workOrders}
            rowKey="id"
            size="middle"
            pagination={{ pageSize: 8 }}
            scroll={{ x: 1300 }}
          />
        ) : (
          <Empty description="暂无工单记录" />
        )}
      </div>

      <Modal
        title="新建售后工单"
        open={createVisible}
        onCancel={() => { setCreateVisible(false); createForm.resetFields(); }}
        onOk={() => createForm.submit()}
        width={600}
      >
        <Form form={createForm} layout="vertical" onFinish={handleCreate}>
          <div style={{ display: 'flex', gap: 16 }}>
            <Form.Item label="问题类型" name="type" rules={[{ required: true, message: '请选择' }]} style={{ flex: 1 }}>
              <Select
                placeholder="选择问题类型"
                options={Object.entries(typeMap).map(([k, v]) => ({ value: k, label: v.text }))}
              />
            </Form.Item>
            <Form.Item label="优先级" name="priority" initialValue="medium" style={{ width: 140 }}>
              <Select
                options={Object.entries(priorityMap).map(([k, v]) => ({ value: k, label: v.text }))}
              />
            </Form.Item>
          </div>
          <Form.Item label="关联订单号（选填）" name="orderId" initialValue={currentOrder?.id}>
            <Input placeholder="如有具体订单请填写" />
          </Form.Item>
          <Form.Item label="问题描述" name="description" rules={[{ required: true, message: '请描述问题' }, { min: 5, message: '至少5字' }]}>
            <TextArea rows={4} placeholder="描述读者反馈的问题现象和诉求..." />
          </Form.Item>
          <Form.Item label="处理人" name="handler" initialValue={operator}>
            <Input placeholder="默认为当前操作员" />
          </Form.Item>
          <Form.Item label="给读者的话术（选填，留空将按问题类型自动生成）" name="feedbackTemplate">
            <TextArea rows={3} placeholder="自定义回复给读者的话术，不填将自动生成..." />
          </Form.Item>
          {!currentUser && (
            <Alert type="warning" message="请先在「订单查询」中选择用户，否则工单无法关联用户" />
          )}
        </Form>
      </Modal>

      <Modal
        title={`工单详情 - ${selectedWo?.id || ''}`}
        open={detailVisible}
        onCancel={() => { setDetailVisible(false); setResolveFeedback(''); }}
        footer={[
          selectedWo?.status === 'pending' && (
            <Button key="start" type="primary" onClick={() => { handleUpdateStatus(selectedWo!, 'processing'); setDetailVisible(false); }}>
              开始处理
            </Button>
          ),
          selectedWo?.status === 'processing' && (
            <Button key="resolve" type="primary" onClick={() => {
              handleUpdateStatus(selectedWo!, 'resolved', resolveFeedback || undefined);
              setDetailVisible(false);
              setResolveFeedback('');
            }}>
              标记解决
            </Button>
          ),
          <Button key="close" onClick={() => { setDetailVisible(false); setResolveFeedback(''); }}>关闭</Button>,
        ].filter(Boolean)}
        width={640}
      >
        {selectedWo && (
          <div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
              <Tag color={typeMap[selectedWo.type].color}>{typeMap[selectedWo.type].text}</Tag>
              <Tag color={statusMap[selectedWo.status].color} icon={statusMap[selectedWo.status].icon}>
                {statusMap[selectedWo.status].text}
              </Tag>
              <Tag color={priorityMap[selectedWo.priority].color}>优先级：{priorityMap[selectedWo.priority].text}</Tag>
            </div>
            <div style={{ marginBottom: 12 }}>
              <Text type="secondary">用户：</Text> {selectedWo.userName || selectedWo.userId}
              &nbsp;&nbsp;·&nbsp;&nbsp;
              <Text type="secondary">处理人：</Text> {selectedWo.handler || '未分配'}
            </div>
            {selectedWo.bookTitle && (
              <div style={{ marginBottom: 12 }}>
                <Text type="secondary">作品：</Text> {selectedWo.bookTitle}
                {selectedWo.chapterNo && ` 第${selectedWo.chapterNo}章`}
                &nbsp;&nbsp;·&nbsp;&nbsp;
                <Text type="secondary">关联订单：</Text> {selectedWo.orderId || '无'}
              </div>
            )}
            <div style={{ marginBottom: 12 }}>
              <Text type="secondary">问题描述：</Text>
              <div style={{ marginTop: 4, padding: '8px 12px', background: '#f5f5f5', borderRadius: 6 }}>
                {selectedWo.description}
              </div>
            </div>
            <div style={{ marginBottom: 8, fontSize: 12, color: '#999' }}>
              创建时间：{selectedWo.createTime}
              {selectedWo.updateTime && ` · 更新时间：${selectedWo.updateTime}`}
              {selectedWo.resolveTime && ` · 解决时间：${selectedWo.resolveTime}`}
            </div>
            <div style={{ marginTop: 12 }}>
              <Text strong>给读者的话术：</Text>
            </div>
            {selectedWo.feedbackTemplate ? (
              <>
                <div className="feedback-box" style={{ marginTop: 8 }}>
                  {selectedWo.feedbackTemplate}
                </div>
                <Button
                  size="small"
                  icon={<CopyOutlined />}
                  style={{ marginTop: 8 }}
                  onClick={() => copyToClipboard(selectedWo.feedbackTemplate!)}
                >
                  复制话术
                </Button>
              </>
            ) : (
              <div style={{ marginTop: 8, padding: '8px 12px', background: '#fafafa', borderRadius: 6, color: '#999', fontSize: 13 }}>
                暂无话术，标记解决后将自动生成
              </div>
            )}
            {selectedWo.status === 'processing' && (
              <div style={{ marginTop: 12 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>标记解决时可补充/覆盖话术（留空将自动生成）：</Text>
                <TextArea
                  rows={3}
                  value={resolveFeedback}
                  onChange={(e) => setResolveFeedback(e.target.value)}
                  placeholder="输入自定义话术，留空则自动生成解决话术..."
                  style={{ marginTop: 6 }}
                />
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default WorkOrderPanel;
