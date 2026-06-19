import React, { useEffect, useState } from 'react';
import {
  Tabs,
  Form,
  Input,
  InputNumber,
  Button,
  Select,
  Empty,
  message,
  Table,
  Tag,
  Space,
  Typography,
  Modal,
  Alert,
  Dropdown,
  DatePicker,
} from 'antd';
import {
  CopyOutlined,
  GiftOutlined,
  DollarOutlined,
  FileTextOutlined,
  HistoryOutlined,
  CheckCircleOutlined,
  InfoCircleOutlined,
  DownloadOutlined,
  FilterOutlined,
  DownOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { User, Order, Book, Chapter, CompensationRecord, WorkOrder } from '../../shared/types';

const { TextArea } = Input;
const { Text } = Typography;
const { RangePicker } = DatePicker;

interface Props {
  currentUser: User | null;
  currentOrder: Order | null;
  currentBook: Book | null;
  currentWorkOrder: WorkOrder | null;
  source?: CompensationRecord['source'];
  defaultTab?: string;
  operator: string;
  onComplete?: (record: CompensationRecord) => void;
}

const CompensationPage: React.FC<Props> = ({
  currentUser,
  currentOrder,
  currentBook,
  currentWorkOrder,
  source,
  defaultTab = 'reissue',
  operator,
  onComplete,
}) => {
  const [books, setBooks] = useState<Book[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [history, setHistory] = useState<CompensationRecord[]>([]);
  const [allRecords, setAllRecords] = useState<CompensationRecord[]>([]);
  const [selectedBookId, setSelectedBookId] = useState<string | undefined>(currentBook?.id);
  const [activeTab, setActiveTab] = useState<string>(defaultTab);
  const [lastResult, setLastResult] = useState<{
    success: boolean;
    record: CompensationRecord;
    message: string;
  } | null>(null);
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');

  const [filterType, setFilterType] = useState<string | undefined>();
  const [filterUserId, setFilterUserId] = useState<string | undefined>(currentUser?.id);
  const [dateRange, setDateRange] = useState<[string, string] | undefined>();

  const [reissueForm] = Form.useForm();
  const [refundForm] = Form.useForm();
  const [disputeForm] = Form.useForm();

  useEffect(() => {
    window.api.getBooks().then(setBooks);
  }, []);

  useEffect(() => {
    if (currentBook) setSelectedBookId(currentBook.id);
  }, [currentBook]);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    if (selectedBookId) {
      window.api.getBookChapters(selectedBookId).then(setChapters);
    } else {
      setChapters([]);
    }
  }, [selectedBookId]);

  const loadHistory = async () => {
    if (currentUser) {
      const data = await window.api.getCompensationHistory(currentUser.id);
      setHistory(data);
    }
  };

  const loadAllRecords = async () => {
    const filters: { userId?: string; startTime?: string; endTime?: string; type?: string } = {};
    if (filterUserId) filters.userId = filterUserId;
    if (filterType) filters.type = filterType;
    if (dateRange) {
      filters.startTime = dateRange[0];
      filters.endTime = dateRange[1];
    }
    const data = await window.api.getAllCompensationRecords(filters);
    setAllRecords(data);
  };

  useEffect(() => {
    loadHistory();
    loadAllRecords();
  }, [currentUser, lastResult, filterType, filterUserId, dateRange]);

  useEffect(() => {
    if (currentOrder && selectedBookId === undefined) {
      setSelectedBookId(currentOrder.bookId);
    }
    if (currentOrder) {
      reissueForm.setFieldsValue({
        orderId: currentOrder.id,
        bookId: currentOrder.bookId,
      });
      refundForm.setFieldsValue({
        orderId: currentOrder.id,
        amount: currentOrder.amount,
        remark: `订单 ${currentOrder.id}（${currentOrder.bookTitle} 第${currentOrder.chapterNo}章）退款`,
      });
      disputeForm.setFieldsValue({
        orderId: currentOrder.id,
        remark: `用户反馈订单 ${currentOrder.id} 存在问题，需核实处理`,
      });
    }
  }, [currentOrder]);

  const handleReissue = async (values: { bookId: string; chapterIds: string[]; remark?: string; orderId?: string }) => {
    if (!currentUser) return;
    if (!values.chapterIds || values.chapterIds.length === 0) {
      message.warning('请选择要补发的章节');
      return;
    }
    try {
      const actualSource = currentWorkOrder ? 'workorder_page' : source;
      const res = await window.api.reissueChapter({
        userId: currentUser.id,
        bookId: values.bookId,
        chapterIds: values.chapterIds,
        operator,
        orderId: values.orderId || currentOrder?.id,
        source: actualSource,
        workOrderId: currentWorkOrder?.id,
      });
      setLastResult(res);
      setFeedbackText(res.record.feedbackTemplate);
      setFeedbackVisible(true);
      message.success(res.message);
      reissueForm.resetFields(['chapterIds']);
      if (onComplete) onComplete(res.record);
    } catch (e) {
      message.error('补发失败，请稍后重试');
    }
  };

  const handleRefund = async (values: { amount: number; orderId?: string; remark: string }) => {
    if (!currentUser) return;
    if (!values.amount || values.amount <= 0) {
      message.warning('请填写有效的退款书币数量');
      return;
    }
    try {
      const actualSource = currentWorkOrder ? 'workorder_page' : source;
      const res = await window.api.refundCoins({
        userId: currentUser.id,
        amount: values.amount,
        orderId: values.orderId,
        operator,
        remark: values.remark,
        source: actualSource,
        workOrderId: currentWorkOrder?.id,
      });
      setLastResult(res);
      setFeedbackText(res.record.feedbackTemplate);
      setFeedbackVisible(true);
      message.success(res.message);
      if (onComplete) onComplete(res.record);
    } catch (e) {
      message.error('退款失败，请稍后重试');
    }
  };

  const handleDispute = async (values: { orderId?: string; remark: string }) => {
    if (!currentUser) return;
    if (!values.remark || !values.remark.trim()) {
      message.warning('请填写争议说明');
      return;
    }
    try {
      const actualSource = currentWorkOrder ? 'workorder_page' : source;
      const res = await window.api.registerDispute({
        userId: currentUser.id,
        orderId: values.orderId,
        remark: values.remark,
        operator,
        source: actualSource,
        workOrderId: currentWorkOrder?.id,
      });
      setLastResult(res);
      setFeedbackText(res.record.feedbackTemplate);
      setFeedbackVisible(true);
      message.success(res.message);
      disputeForm.resetFields();
      if (onComplete) onComplete(res.record);
    } catch (e) {
      message.error('登记失败，请稍后重试');
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(
      () => message.success('反馈文案已复制到剪贴板'),
      () => message.error('复制失败，请手动选择复制')
    );
  };

  const handleExportCsv = async (type?: 'chapter_reissue' | 'coin_refund' | 'dispute') => {
    const records = type ? allRecords.filter((r) => r.type === type) : allRecords;
    if (!records.length) {
      message.warning('当前筛选条件下没有记录可导出');
      return;
    }
    try {
      const csvContent = await window.api.exportCompensationCsv(records);
      const BOM = '\uFEFF';
      const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const now = new Date();
      const pad = (n: number) => n.toString().padStart(2, '0');
      const typeSuffix = type ? `_${typeMap[type].text}` : '';
      a.download = `补偿记录${typeSuffix}_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      message.success(`已导出 ${records.length} 条记录`);
    } catch (e) {
      message.error('导出失败');
    }
  };

  const typeMap: Record<string, { color: string; text: string; icon: React.ReactNode }> = {
    chapter_reissue: { color: 'blue', text: '补发章节', icon: <GiftOutlined /> },
    coin_refund: { color: 'green', text: '退回书币', icon: <DollarOutlined /> },
    dispute: { color: 'orange', text: '争议登记', icon: <FileTextOutlined /> },
  };

  const historyColumns: ColumnsType<CompensationRecord> = [
    {
      title: '处理时间',
      dataIndex: 'createTime',
      key: 'createTime',
      width: 170,
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (v) => {
        const m = typeMap[v];
        return (
          <Tag color={m.color} icon={m.icon}>
            {m.text}
          </Tag>
        );
      },
    },
    {
      title: '作品',
      dataIndex: 'bookTitle',
      key: 'bookTitle',
      width: 140,
      ellipsis: true,
      render: (v) => v || '-',
    },
    {
      title: '章节',
      dataIndex: 'chapterTitles',
      key: 'chapterTitles',
      width: 160,
      ellipsis: true,
      render: (v) => v ? v.join('、') : '-',
    },
    {
      title: '详情',
      dataIndex: 'remark',
      key: 'remark',
      ellipsis: true,
    },
    {
      title: '数量/金额',
      key: 'qty',
      width: 100,
      align: 'center',
      render: (_, r) => {
        if (r.type === 'chapter_reissue') return `${r.chapterIds?.length || 0} 章`;
        if (r.type === 'coin_refund') return `${r.amount} 书币`;
        return '-';
      },
    },
    {
      title: '关联订单',
      dataIndex: 'orderId',
      key: 'orderId',
      width: 170,
      render: (v) => (v ? <Text code>{v}</Text> : '-'),
    },
    {
      title: '操作员',
      dataIndex: 'operator',
      key: 'operator',
      width: 100,
    },
  ];

  const exportColumns: ColumnsType<CompensationRecord> = [
    {
      title: '处理时间',
      dataIndex: 'createTime',
      key: 'createTime',
      width: 170,
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (v) => {
        const m = typeMap[v];
        return (
          <Tag color={m.color} icon={m.icon}>
            {m.text}
          </Tag>
        );
      },
    },
    {
      title: '来源',
      dataIndex: 'source',
      key: 'source',
      width: 80,
      align: 'center',
      render: (v) => {
        const map: Record<string, { text: string; color: string }> = {
          order_page: { text: '订单页', color: 'blue' },
          permission_page: { text: '权限页', color: 'cyan' },
          workorder_page: { text: '工单页', color: 'purple' },
        };
        const s = map[v];
        return s ? <Tag color={s.color}>{s.text}</Tag> : '-';
      },
    },
    {
      title: '作品',
      dataIndex: 'bookTitle',
      key: 'bookTitle',
      width: 140,
      ellipsis: true,
      render: (v) => v || '-',
    },
    {
      title: '章节',
      dataIndex: 'chapterTitles',
      key: 'chapterTitles',
      width: 160,
      ellipsis: true,
      render: (v) => v ? v.join('、') : '-',
    },
    {
      title: '详情',
      dataIndex: 'remark',
      key: 'remark',
      ellipsis: true,
    },
    {
      title: '数量/金额',
      key: 'qty',
      width: 100,
      align: 'center',
      render: (_, r) => {
        if (r.type === 'chapter_reissue') return `${r.chapterIds?.length || 0} 章`;
        if (r.type === 'coin_refund') return `${r.amount} 书币`;
        return '-';
      },
    },
    {
      title: '关联订单',
      dataIndex: 'orderId',
      key: 'orderId',
      width: 170,
      render: (v) => (v ? <Text code>{v}</Text> : '-'),
    },
    {
      title: '关联工单',
      dataIndex: 'workOrderId',
      key: 'workOrderId',
      width: 150,
      render: (v) => (v ? <Text code style={{ color: '#722ed1' }}>{v}</Text> : '-'),
    },
    {
      title: '操作员',
      dataIndex: 'operator',
      key: 'operator',
      width: 100,
    },
    {
      title: '用户',
      key: 'user',
      width: 100,
      render: (_, r) => r.userName || r.userId,
    },
    {
      title: '处理结果',
      key: 'result',
      width: 80,
      align: 'center',
      render: () => <Tag color="green">已完成</Tag>,
    },
  ];

  if (!currentUser) {
    return (
      <div className="page-card">
        <Empty description="请先在「订单查询」中搜索并选择用户" />
      </div>
    );
  }

  return (
    <div>
      <div className="user-info-bar" style={{ marginBottom: 16 }}>
        <div className="user-left">
          <div className="user-avatar">{currentUser.nickname.charAt(0)}</div>
          <div>
            <div className="user-name">{currentUser.nickname}</div>
            <div className="user-sub">
              ID: {currentUser.id} | 手机尾号: ****{currentUser.phoneLast4}
            </div>
          </div>
        </div>
        <div className="user-stats">
          <div className="stat-item">
            <div className="stat-value">VIP {currentUser.vipLevel}</div>
            <div className="stat-label">会员等级</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">{currentUser.coinBalance}</div>
            <div className="stat-label">当前书币余额</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">{history.length}</div>
            <div className="stat-label">历史处理数</div>
          </div>
        </div>
      </div>

      <div className="page-card">
        <Tabs
          size="large"
          activeKey={activeTab}
          onChange={setActiveTab}
          tabBarExtraContent={
            <div className="tabs-extra">
              <Text type="secondary" style={{ fontSize: 12 }}>
                <InfoCircleOutlined /> 操作完成后将自动生成可复制的反馈文案
              </Text>
            </div>
          }
          items={[
            {
              key: 'reissue',
              label: (
                <span>
                  <GiftOutlined /> 补发章节
                </span>
              ),
              children: (
                <Form form={reissueForm} layout="vertical" onFinish={handleReissue}>
                  <Alert
                    type="info"
                    showIcon
                    style={{ marginBottom: 16 }}
                    message="适用场景"
                    description='读者反馈"我买了但看不了"、章节已扣款但仍显示锁住、VIP章节无法阅读等情况。'
                  />
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                    <Form.Item
                      label="选择作品"
                      name="bookId"
                      rules={[{ required: true, message: '请选择作品' }]}
                      style={{ flex: 1, minWidth: 280 }}
                      initialValue={selectedBookId}
                    >
                      <Select
                        placeholder="请选择作品"
                        onChange={(v) => {
                          setSelectedBookId(v);
                          reissueForm.setFieldsValue({ chapterIds: [] });
                        }}
                        options={books.map((b) => ({
                          value: b.id,
                          label: `${b.title}（${b.author}，共${b.totalChapters}章）`,
                        }))}
                      />
                    </Form.Item>
                  </div>
                  <Form.Item label="关联订单号（选填）" name="orderId" initialValue={currentOrder?.id}>
                    <Input placeholder="关联订单号，便于运营对账复盘" />
                  </Form.Item>
                  <Form.Item
                    label="选择需补发的章节（可多选）"
                    name="chapterIds"
                    rules={[{ required: true, message: '请至少选择一个章节' }]}
                  >
                    <Select
                      mode="multiple"
                      placeholder="选择章节"
                      style={{ width: '100%' }}
                      showSearch
                      optionFilterProp="label"
                      disabled={!selectedBookId}
                      maxTagCount="responsive"
                      options={chapters
                        .filter((c) => c.unlockType !== 'free')
                        .map((c) => ({
                          value: c.id,
                          label: `第${c.chapterNo}章 - ${c.title}（${c.price}书币）`,
                        }))}
                    />
                  </Form.Item>
                  <Form.Item>
                    <Space>
                      <Button type="primary" htmlType="submit" icon={<GiftOutlined />} size="large">
                        确认补发
                      </Button>
                      <Button
                        onClick={() => {
                          const allLocked = chapters
                            .filter((c) => c.unlockType !== 'free')
                            .map((c) => c.id);
                          reissueForm.setFieldsValue({ chapterIds: allLocked });
                        }}
                      >
                        选中该作品全部非免费章节
                      </Button>
                    </Space>
                  </Form.Item>
                </Form>
              ),
            },
            {
              key: 'refund',
              label: (
                <span>
                  <DollarOutlined /> 退回书币
                </span>
              ),
              children: (
                <Form form={refundForm} layout="vertical" onFinish={handleRefund}>
                  <Alert
                    type="warning"
                    showIcon
                    style={{ marginBottom: 16 }}
                    message="适用场景"
                    description='读者反馈"孩子误购"、重复扣款、内容质量问题要求退款等情况。退款将直接增加用户书币余额。'
                  />
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                    <Form.Item label="关联订单号（选填）" name="orderId" style={{ flex: 1, minWidth: 260 }}>
                      <Input placeholder="可关联具体订单号，便于财务核对" />
                    </Form.Item>
                    <Form.Item
                      label="退书币数量"
                      name="amount"
                      rules={[
                        { required: true, message: '请输入数量' },
                        { type: 'number', min: 1, message: '最少退 1 书币' },
                      ]}
                      style={{ width: 200 }}
                    >
                      <InputNumber min={1} style={{ width: '100%' }} addonAfter="书币" />
                    </Form.Item>
                  </div>
                  <Form.Item
                    label="退款原因 / 备注"
                    name="remark"
                    rules={[{ required: true, message: '请填写退款说明' }]}
                  >
                    <TextArea
                      rows={3}
                      placeholder="例如：家长反馈孩子未经允许误购章节，经核实后同意退款"
                    />
                  </Form.Item>
                  <Form.Item>
                    <Space>
                      <Button type="primary" htmlType="submit" icon={<DollarOutlined />} size="large" danger>
                        确认退书币
                      </Button>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        当前余额 {currentUser.coinBalance} 书币，退款后余额将增加
                      </Text>
                    </Space>
                  </Form.Item>
                </Form>
              ),
            },
            {
              key: 'dispute',
              label: (
                <span>
                  <FileTextOutlined /> 争议登记
                </span>
              ),
              children: (
                <Form form={disputeForm} layout="vertical" onFinish={handleDispute}>
                  <Alert
                    type="error"
                    showIcon
                    style={{ marginBottom: 16 }}
                    message="适用场景"
                    description='读者反馈"章节价格不对"、长期无法观看、要求现金退款、投诉等需升级处理的争议问题。登记后将流转至专员处理。'
                  />
                  <Form.Item label="关联订单号（选填）" name="orderId">
                    <Input placeholder="如有具体订单请填写，便于快速定位问题" />
                  </Form.Item>
                  <Form.Item
                    label="争议描述"
                    name="remark"
                    rules={[
                      { required: true, message: '请详细描述争议内容' },
                      { min: 10, message: '请至少输入 10 个字描述问题' },
                    ]}
                  >
                    <TextArea
                      rows={5}
                      placeholder="请详细记录：1）问题现象；2）用户诉求；3）已尝试的解决方案；4）其他补充说明..."
                    />
                  </Form.Item>
                  <Form.Item>
                    <Button type="primary" htmlType="submit" icon={<FileTextOutlined />} size="large">
                      登记争议并生成反馈
                    </Button>
                  </Form.Item>
                </Form>
              ),
            },
            {
              key: 'history',
              label: (
                <span>
                  <HistoryOutlined /> 处理历史
                </span>
              ),
              children: (
                <>
                  {history.length > 0 ? (
                    <Table
                      columns={historyColumns}
                      dataSource={history}
                      rowKey="id"
                      size="middle"
                      pagination={{ pageSize: 8 }}
                      expandable={{
                        expandedRowRender: (record) => (
                          <div>
                            <Text type="secondary" style={{ fontSize: 12 }}>
                              反馈文案（可直接复制给读者）：
                            </Text>
                            <div className="feedback-box" style={{ marginTop: 8 }}>
                              {record.feedbackTemplate}
                            </div>
                            <Button
                              size="small"
                              icon={<CopyOutlined />}
                              onClick={() => copyToClipboard(record.feedbackTemplate)}
                            >
                              复制反馈文案
                            </Button>
                          </div>
                        ),
                      }}
                    />
                  ) : (
                    <Empty description="该用户暂无处理历史" />
                  )}
                </>
              ),
            },
            {
              key: 'audit',
              label: (
                <span>
                  <FilterOutlined /> 操作留痕与导出
                </span>
              ),
              children: (
                <>
                  <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
                    <Select
                      placeholder="操作类型"
                      allowClear
                      style={{ width: 140 }}
                      value={filterType}
                      onChange={setFilterType}
                      options={Object.entries(typeMap).map(([k, v]) => ({ value: k, label: v.text }))}
                    />
                    <Input
                      placeholder="用户ID筛选"
                      allowClear
                      style={{ width: 160 }}
                      value={filterUserId}
                      onChange={(e) => setFilterUserId(e.target.value || undefined)}
                    />
                    <RangePicker
                      onChange={(_, dateStrings) => {
                        if (dateStrings && dateStrings[0] && dateStrings[1]) {
                          setDateRange([dateStrings[0], dateStrings[1]]);
                        } else {
                          setDateRange(undefined);
                        }
                      }}
                    />
                    <Dropdown
                      menu={{
                        items: [
                          { key: 'all', label: '导出全部', onClick: () => handleExportCsv() },
                          { key: 'reissue', label: '导出发送章节', onClick: () => handleExportCsv('chapter_reissue') },
                          { key: 'refund', label: '导出退回书币', onClick: () => handleExportCsv('coin_refund') },
                          { key: 'dispute', label: '导出争议登记', onClick: () => handleExportCsv('dispute') },
                        ],
                      }}
                    >
                      <Button icon={<DownloadOutlined />} type="primary">
                        导出 CSV <DownOutlined />
                      </Button>
                    </Dropdown>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      共 {allRecords.length} 条记录
                    </Text>
                  </div>
                  {allRecords.length > 0 ? (
                    <Table
                      columns={exportColumns}
                      dataSource={allRecords}
                      rowKey="id"
                      size="middle"
                      pagination={{ pageSize: 10 }}
                      scroll={{ x: 1300 }}
                      expandable={{
                        expandedRowRender: (record) => (
                          <div>
                            <Text type="secondary" style={{ fontSize: 12 }}>反馈文案：</Text>
                            <div className="feedback-box" style={{ marginTop: 8 }}>
                              {record.feedbackTemplate}
                            </div>
                            <Button
                              size="small"
                              icon={<CopyOutlined />}
                              style={{ marginTop: 8 }}
                              onClick={() => copyToClipboard(record.feedbackTemplate)}
                            >
                              复制
                            </Button>
                          </div>
                        ),
                      }}
                    />
                  ) : (
                    <Empty description="暂无符合条件的操作记录" />
                  )}
                </>
              ),
            },
          ]}
        />
      </div>

      <Modal
        title={
          <span>
            <CheckCircleOutlined style={{ color: '#52c41a' }} /> 处理成功
          </span>
        }
        open={feedbackVisible}
        onCancel={() => setFeedbackVisible(false)}
        footer={[
          <Button key="copy" type="primary" icon={<CopyOutlined />} onClick={() => copyToClipboard(feedbackText)}>
            复制反馈文案
          </Button>,
          <Button key="close" onClick={() => setFeedbackVisible(false)}>
            关闭
          </Button>,
        ]}
        width={560}
      >
        {lastResult && (
          <>
            <Alert
              style={{ marginBottom: 16 }}
              type="success"
              showIcon
              message={lastResult.message}
              description={`处理单号：${lastResult.record.id}`}
            />
            <Text strong>给读者的标准反馈文案：</Text>
            <div className="feedback-box">{feedbackText}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              <InfoCircleOutlined /> 以上文案已按平台话术模板生成，可直接复制粘贴回复读者。
            </Text>
          </>
        )}
      </Modal>
    </div>
  );
};

export default CompensationPage;
