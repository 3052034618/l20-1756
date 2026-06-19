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
  Tabs,
  Card,
  Row,
  Col,
  Statistic,
  Divider,
  List,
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
  DollarOutlined,
  BarChartOutlined,
  UnorderedListOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { User, Order, Book, WorkOrder, CompensationRecord } from '../../shared/types';

const { Text, Paragraph } = Typography;
const { TextArea } = Input;
const { RangePicker } = DatePicker;

interface Props {
  currentUser: User | null;
  currentOrder: Order | null;
  currentBook: Book | null;
  currentWorkOrder: WorkOrder | null;
  operator: string;
  onUserSelected: (user: User) => void;
  onGoToCompensation: (order?: Order, book?: Book, workOrder?: WorkOrder, source?: CompensationRecord['source'], defaultTab?: string) => void;
  onWorkOrderSelect: (workOrder: WorkOrder) => void;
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
  onWorkOrderSelect,
}) => {
  const [activeTab, setActiveTab] = useState<'list' | 'stats'>('list');
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [filterStatus, setFilterStatus] = useState<string | undefined>();
  const [filterType, setFilterType] = useState<string | undefined>();
  const [statsDateRange, setStatsDateRange] = useState<[string, string] | undefined>();
  const [stats, setStats] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [createVisible, setCreateVisible] = useState(false);
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedWo, setSelectedWo] = useState<WorkOrder | null>(null);
  const [linkCompensations, setLinkCompensations] = useState<CompensationRecord[]>([]);
  const [createForm] = Form.useForm();
  const [resolveFeedback, setResolveFeedback] = useState('');

  const loadWorkOrders = async () => {
    const filters: { status?: string; type?: string; userId?: string } = {};
    if (filterStatus) filters.status = filterStatus;
    if (filterType) filters.type = filterType;
    if (currentUser) filters.userId = currentUser.id;
    const data = await window.api.getWorkOrders(filters);
    setWorkOrders(data);
  };

  const loadStats = async () => {
    setStatsLoading(true);
    try {
      const filters: any = {};
      if (statsDateRange && statsDateRange[0]) filters.startTime = statsDateRange[0];
      if (statsDateRange && statsDateRange[1]) filters.endTime = statsDateRange[1];
      const data = await window.api.getWorkOrderStats(filters);
      setStats(data);
    } catch (e) {
      message.error('加载统计数据失败');
    } finally {
      setStatsLoading(false);
    }
  };

  const loadLinkCompensations = async (wo: WorkOrder) => {
    if (!wo.compensationIds || wo.compensationIds.length === 0) {
      setLinkCompensations([]);
      return;
    }
    try {
      const all = await window.api.getAllCompensationRecords({});
      const linked = all.filter((r: CompensationRecord) => wo.compensationIds?.includes(r.id));
      setLinkCompensations(linked);
    } catch (e) {
      setLinkCompensations([]);
    }
  };

  useEffect(() => {
    loadWorkOrders();
  }, [filterStatus, filterType, currentUser]);

  useEffect(() => {
    const handleOpenDetail = (ev: any) => {
      const wo: WorkOrder = ev.detail;
      if (wo) {
        setSelectedWo(wo);
        setDetailVisible(true);
      }
    };
    window.addEventListener('open-workorder-detail', handleOpenDetail as EventListener);
    return () => {
      window.removeEventListener('open-workorder-detail', handleOpenDetail as EventListener);
    };
  }, []);

  useEffect(() => {
    if (activeTab === 'stats') {
      loadStats();
    }
  }, [activeTab, statsDateRange]);

  useEffect(() => {
    if (selectedWo) {
      loadLinkCompensations(selectedWo);
    }
  }, [selectedWo, detailVisible]);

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

  const handleGoToCompensation = (wo: WorkOrder, tab: string) => {
    onWorkOrderSelect(wo);
    setDetailVisible(false);
    const order = wo.orderId ? { id: wo.orderId, bookId: wo.bookId, bookTitle: wo.bookTitle, chapterId: wo.chapterNo, chapterNo: wo.chapterNo, chapterTitle: wo.chapterTitle, payStatus: 'success' as const } as Order : undefined;
    const book = wo.bookId ? { id: wo.bookId, title: wo.bookTitle } as Book : undefined;
    onGoToCompensation(order, book, wo, 'workorder_page', tab);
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

  const handleStatsClick = (key: string, value: string) => {
    if (key === 'type') setFilterType(value);
    if (key === 'status') setFilterStatus(value);
    setActiveTab('list');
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
      width: 210,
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

  const compensationTypeMap: Record<string, { text: string; color: string }> = {
    chapter_reissue: { text: '补发章节', color: 'blue' },
    coin_refund: { text: '退回书币', color: 'green' },
    dispute: { text: '争议登记', color: 'orange' },
  };

  return (
    <div>
      <div className="page-card">
        <Tabs
          activeKey={activeTab}
          onChange={(k) => setActiveTab(k as 'list' | 'stats')}
          items={[
            {
              key: 'list',
              label: <span><UnorderedListOutlined /> 工单列表</span>,
              children: (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <div className="page-title" style={{ marginBottom: 0 }}>售后工单列表</div>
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
                </>
              ),
            },
            {
              key: 'stats',
              label: <span><BarChartOutlined /> 复盘视图</span>,
              children: (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                    <div className="page-title" style={{ marginBottom: 0 }}>工单复盘统计</div>
                    <Space>
                      <RangePicker
                        onChange={(_, dateStrings) => {
                          if (dateStrings && dateStrings[0] && dateStrings[1]) {
                            setStatsDateRange([dateStrings[0], dateStrings[1]]);
                          } else {
                            setStatsDateRange(undefined);
                          }
                        }}
                      />
                      <Button icon={<ReloadOutlined />} onClick={loadStats} loading={statsLoading}>
                        刷新
                      </Button>
                    </Space>
                  </div>

                  {stats ? (
                    <>
                      <Row gutter={16} style={{ marginBottom: 20 }}>
                        <Col span={8}>
                          <Card>
                            <Statistic
                              title="工单总数"
                              value={stats.totalCount}
                              prefix={<FileTextOutlined />}
                              valueStyle={{ color: '#1677ff' }}
                            />
                          </Card>
                        </Col>
                        <Col span={8}>
                          <Card>
                            <Statistic
                              title="平均处理耗时"
                              value={stats.avgDuration}
                              prefix={<ClockCircleOutlined />}
                              valueStyle={{ color: '#52c41a' }}
                            />
                          </Card>
                        </Col>
                        <Col span={8}>
                          <Card>
                            <Statistic
                              title="待处理数"
                              value={stats.byStatus?.find((s: any) => s.statusKey === 'pending')?.count || 0}
                              prefix={<ExclamationCircleOutlined />}
                              valueStyle={{ color: '#faad14' }}
                            />
                          </Card>
                        </Col>
                      </Row>

                      <Row gutter={16}>
                        <Col span={12}>
                          <Card title="按问题类型统计" size="small">
                            {stats.byType?.length > 0 ? (
                              <List
                                dataSource={stats.byType}
                                renderItem={(item: any) => (
                                  <List.Item
                                    actions={[
                                      <Button
                                        size="small"
                                        type="link"
                                        onClick={() => handleStatsClick('type', item.typeKey)}
                                      >
                                        查看明细
                                      </Button>
                                    ]}
                                  >
                                    <List.Item.Meta
                                      avatar={<Badge color={typeMap[item.typeKey]?.color || 'default'} />}
                                      title={item.type}
                                      description={
                                        <Space>
                                          <Text strong style={{ fontSize: 16, color: '#1f1f1f' }}>{item.count} 笔</Text>
                                          <Text type="secondary" style={{ fontSize: 12 }}>
                                            平均耗时：<Tag color="blue" style={{ marginLeft: 4 }}>{item.avgDuration}</Tag>
                                          </Text>
                                        </Space>
                                      }
                                    />
                                  </List.Item>
                                )}
                              />
                            ) : (
                              <Empty description="暂无数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                            )}
                          </Card>
                        </Col>

                        <Col span={12}>
                          <Card title="按状态统计" size="small">
                            {stats.byStatus?.length > 0 ? (
                              <List
                                dataSource={stats.byStatus}
                                renderItem={(item: any) => (
                                  <List.Item
                                    actions={[
                                      <Button
                                        size="small"
                                        type="link"
                                        onClick={() => handleStatsClick('status', item.statusKey)}
                                      >
                                        查看明细
                                      </Button>
                                    ]}
                                  >
                                    <List.Item.Meta
                                      avatar={statusMap[item.statusKey]?.icon}
                                      title={
                                        <Tag color={statusMap[item.statusKey]?.color}>
                                          {item.status}
                                        </Tag>
                                      }
                                      description={
                                        <Space>
                                          <Text strong style={{ fontSize: 16, color: '#1f1f1f' }}>{item.count} 笔</Text>
                                          {item.avgDuration !== '-' && (
                                            <Text type="secondary" style={{ fontSize: 12 }}>
                                              平均耗时：<Tag color="blue" style={{ marginLeft: 4 }}>{item.avgDuration}</Tag>
                                            </Text>
                                          )}
                                        </Space>
                                      }
                                    />
                                  </List.Item>
                                )}
                              />
                            ) : (
                              <Empty description="暂无数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                            )}
                          </Card>
                        </Col>
                      </Row>

                      <Divider />

                      <Card title="按处理人统计" size="small" style={{ marginTop: 16 }}>
                        {stats.byHandler?.length > 0 ? (
                          <Table
                            rowKey="handler"
                            size="small"
                            pagination={false}
                            dataSource={stats.byHandler}
                            columns={[
                              {
                                title: '处理人',
                                dataIndex: 'handler',
                                key: 'handler',
                                width: 200,
                                render: (v) => (
                                  <Space>
                                    <UserOutlined />
                                    {v}
                                  </Space>
                                ),
                              },
                              {
                                title: '处理数量',
                                dataIndex: 'count',
                                key: 'count',
                                width: 120,
                                align: 'center',
                                render: (v) => <Text strong>{v} 笔</Text>,
                              },
                              {
                                title: '平均耗时',
                                dataIndex: 'avgDuration',
                                key: 'avgDuration',
                                align: 'center',
                                render: (v) => v || '-',
                              },
                            ]}
                          />
                        ) : (
                          <Empty description="暂无数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                        )}
                      </Card>
                    </>
                  ) : (
                    <div style={{ textAlign: 'center', padding: '60px 0' }}>
                      <Empty description={statsLoading ? '加载中...' : '暂无统计数据'} />
                    </div>
                  )}
                </>
              ),
            },
          ]}
        />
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
            <Button key="start" type="primary" icon={<PlayCircleOutlined />} onClick={() => { handleUpdateStatus(selectedWo!, 'processing'); }}>
              开始处理
            </Button>
          ),
          selectedWo?.status === 'processing' && (
            <>
              <Button key="reissue" icon={<GiftOutlined />} onClick={() => handleGoToCompensation(selectedWo!, 'reissue')}>
                去补发
              </Button>
              <Button key="refund" icon={<DollarOutlined />} onClick={() => handleGoToCompensation(selectedWo!, 'refund')}>
                去退款
              </Button>
              <Button key="dispute" icon={<FileTextOutlined />} onClick={() => handleGoToCompensation(selectedWo!, 'dispute')}>
                争议登记
              </Button>
              <Button key="resolve" type="primary" onClick={() => {
                handleUpdateStatus(selectedWo!, 'resolved', resolveFeedback || undefined);
                setDetailVisible(false);
                setResolveFeedback('');
              }}>
                标记解决
              </Button>
            </>
          ),
          <Button key="close" onClick={() => { setDetailVisible(false); setResolveFeedback(''); }}>关闭</Button>,
        ].filter(Boolean)}
        width={680}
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

            {linkCompensations.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <div style={{ marginBottom: 8 }}>
                  <Text strong>处理链路（{linkCompensations.length} 条）：</Text>
                </div>
                <div style={{ padding: '12px', background: '#fafafa', borderRadius: 6 }}>
                  {linkCompensations.map((c, idx) => (
                    <div key={c.id} style={{ display: 'flex', gap: 12, padding: '8px 0', borderBottom: idx < linkCompensations.length - 1 ? '1px dashed #e8e8e8' : 'none' }}>
                      <Tag color={compensationTypeMap[c.type]?.color}>
                        {compensationTypeMap[c.type]?.text || c.type}
                      </Tag>
                      <div style={{ flex: 1 }}>
                        <div>
                          <Text code style={{ fontSize: 12 }}>{c.id}</Text>
                          <Text type="secondary" style={{ marginLeft: 12, fontSize: 12 }}>{c.createTime}</Text>
                        </div>
                        <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>
                          {c.bookTitle && `作品：${c.bookTitle}`}
                          {c.chapterTitles?.length && ` · 章节：${c.chapterTitles.join('、')}`}
                          {c.amount && ` · 金额：${c.amount}书币`}
                        </div>
                        {c.feedbackTemplate && (
                          <div style={{ fontSize: 12, color: '#888', marginTop: 4, padding: '4px 8px', background: '#fff', borderRadius: 4 }}>
                            {c.feedbackTemplate}
                          </div>
                        )}
                      </div>
                      <Button
                        size="small"
                        icon={<CopyOutlined />}
                        onClick={() => copyToClipboard(c.feedbackTemplate)}
                        disabled={!c.feedbackTemplate}
                      >
                        复制话术
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Divider />

            <div style={{ marginTop: 4 }}>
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
