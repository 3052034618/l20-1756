import React, { useState } from 'react';
import {
  Input,
  Button,
  Table,
  Tag,
  Space,
  Empty,
  Alert,
  Typography,
  message,
} from 'antd';
import {
  SearchOutlined,
  UserOutlined,
  GiftOutlined,
  EyeOutlined,
  ExclamationCircleOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  NumberOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { User, Order, Book, OrderSearchResult, CompensationRecord } from '../../shared/types';

const { Text } = Typography;

interface Props {
  onUserSelected: (user: User) => void;
  onOrderClick: (order: Order) => void;
  onOrderHighlight: (order: Order) => void;
  currentUser: User | null;
  currentOrder: Order | null;
  onGoToCompensation: (order?: Order, book?: Book, workOrder?: any, source?: CompensationRecord['source']) => void;
}

const ORDER_ID_PATTERN = /^o\d{13,}$/;

const OrderSearch: React.FC<Props> = ({
  onUserSelected,
  onOrderClick,
  onOrderHighlight,
  currentUser,
  currentOrder,
  onGoToCompensation,
}) => {
  const [keyword, setKeyword] = useState('');
  const [searchedUser, setSearchedUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);
  const [orderDirectSearch, setOrderDirectSearch] = useState(false);

  const handleSearch = async () => {
    if (!keyword.trim()) {
      setSearchError('请输入用户昵称、手机号后四位或订单号');
      return;
    }
    setLoading(true);
    setSearchError(null);
    setHighlightedOrderId(null);
    setOrderDirectSearch(false);

    try {
      const isOrderId = ORDER_ID_PATTERN.test(keyword.trim());
      if (isOrderId) {
        const result: OrderSearchResult | null = await window.api.searchOrder(keyword.trim());
        if (result) {
          setSearchedUser(result.user);
          onUserSelected(result.user);
          onOrderHighlight(result.order);
          const userOrders = await window.api.getUserOrders(result.user.id);
          setOrders(userOrders);
          setHighlightedOrderId(result.order.id);
          setOrderDirectSearch(true);
        } else {
          setSearchedUser(null);
          setOrders([]);
          setSearchError('未找到该订单号对应的记录，请核实订单号是否正确');
        }
      } else {
        const user = await window.api.searchUser(keyword);
        if (user) {
          setSearchedUser(user);
          onUserSelected(user);
          const userOrders = await window.api.getUserOrders(user.id);
          setOrders(userOrders);
        } else {
          setSearchedUser(null);
          setOrders([]);
          setSearchError('未找到匹配的用户，请检查输入信息');
        }
      }
    } catch (e) {
      setSearchError('查询失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const payStatusMap: Record<string, { color: string; text: string; icon: React.ReactNode }> = {
    success: { color: 'green', text: '支付成功', icon: <CheckCircleOutlined /> },
    pending: { color: 'orange', text: '处理中', icon: <ClockCircleOutlined /> },
    failed: { color: 'red', text: '支付失败', icon: <CloseCircleOutlined /> },
    refunded: { color: 'default', text: '已退款', icon: <ExclamationCircleOutlined /> },
  };

  const payMethodMap: Record<string, string> = {
    coin: '书币',
    wechat: '微信',
    alipay: '支付宝',
  };

  const columns: ColumnsType<Order> = [
    {
      title: '订单号',
      dataIndex: 'id',
      key: 'id',
      width: 170,
      ellipsis: true,
      render: (v, record) => (
        <Text code={record.id !== highlightedOrderId} strong={record.id === highlightedOrderId}>
          {v}
          {record.id === highlightedOrderId && (
            <Tag color="gold" style={{ marginLeft: 6, fontSize: 10 }}>
              查询命中
            </Tag>
          )}
        </Text>
      ),
    },
    {
      title: '作品名称',
      dataIndex: 'bookTitle',
      key: 'bookTitle',
      width: 160,
      ellipsis: true,
    },
    {
      title: '章节',
      dataIndex: 'chapterTitle',
      key: 'chapterTitle',
      width: 140,
      ellipsis: true,
    },
    {
      title: '章节号',
      dataIndex: 'chapterNo',
      key: 'chapterNo',
      width: 80,
      align: 'center',
    },
    {
      title: '金额(书币)',
      dataIndex: 'amount',
      key: 'amount',
      width: 90,
      align: 'right',
      render: (v) => <strong>{v}</strong>,
    },
    {
      title: '支付方式',
      dataIndex: 'payMethod',
      key: 'payMethod',
      width: 80,
      align: 'center',
      render: (v) => payMethodMap[v] || v,
    },
    {
      title: '扣费时间',
      dataIndex: 'payTime',
      key: 'payTime',
      width: 160,
    },
    {
      title: '支付状态',
      dataIndex: 'payStatus',
      key: 'payStatus',
      width: 100,
      align: 'center',
      render: (v) => {
        const s = payStatusMap[v];
        return (
          <Tag color={s.color} icon={s.icon}>
            {s.text}
          </Tag>
        );
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 180,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => {
              setCurrentOrderState(record);
              onOrderClick(record);
            }}
          >
            查看权限
          </Button>
          <Button
            type="link"
            size="small"
            icon={<GiftOutlined />}
            onClick={() => onGoToCompensation(record, undefined, undefined, 'order_page')}
          >
            去补偿
          </Button>
        </Space>
      ),
    },
  ];

  const setCurrentOrderState = (order: Order) => {
    setHighlightedOrderId(order.id);
  };

  return (
    <div>
      <div className="page-card" style={{ marginBottom: 16 }}>
        <div className="page-title">用户 / 订单搜索</div>
        <Space.Compact style={{ width: '100%', maxWidth: 680 }}>
          <Input
            size="large"
            placeholder="请输入用户昵称 / 手机号后四位 / 订单号（o开头）"
            prefix={<UserOutlined />}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onPressEnter={handleSearch}
            allowClear
          />
          <Button
            type="primary"
            size="large"
            icon={<SearchOutlined />}
            onClick={handleSearch}
            loading={loading}
          >
            查询
          </Button>
        </Space.Compact>
        <div style={{ marginTop: 8 }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            <NumberOutlined /> 输入完整订单号（如 o202506150001）可直接定位读者并高亮该订单
          </Text>
        </div>
        {searchError && (
          <Alert
            style={{ marginTop: 12, maxWidth: 680 }}
            type="warning"
            showIcon
            message={searchError}
            description="可尝试：小明爱看书 / 1234 / 5678 / o202506150001"
          />
        )}
      </div>

      {searchedUser && (
        <>
          <div className="user-info-bar">
            <div className="user-left">
              <div className="user-avatar">{searchedUser.nickname.charAt(0)}</div>
              <div>
                <div className="user-name">{searchedUser.nickname}</div>
                <div className="user-sub">
                  ID: {searchedUser.id} | 手机尾号: ****{searchedUser.phoneLast4} | 注册于{' '}
                  {searchedUser.registerTime}
                </div>
              </div>
            </div>
            <div className="user-stats">
              <div className="stat-item">
                <div className="stat-value">VIP {searchedUser.vipLevel}</div>
                <div className="stat-label">会员等级</div>
              </div>
              <div className="stat-item">
                <div className="stat-value">{searchedUser.coinBalance}</div>
                <div className="stat-label">书币余额</div>
              </div>
              <div className="stat-item">
                <div className="stat-value">{orders.length}</div>
                <div className="stat-label">近期订单</div>
              </div>
            </div>
          </div>

          {orderDirectSearch && highlightedOrderId && (
            <Alert
              style={{ marginBottom: 16 }}
              type="info"
              showIcon
              message="订单号直查结果"
              description={`已通过订单号定位到读者「${searchedUser.nickname}」，该订单在列表中已用金色标签标记。点击「查看权限」可带着该订单进入阅读权限页核对。`}
              closable
            />
          )}

          <div className="page-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <div className="page-title" style={{ marginBottom: 0 }}>
                最近解锁记录
              </div>
              <Space>
                <Button icon={<GiftOutlined />} onClick={() => onGoToCompensation(undefined, undefined, undefined, 'order_page')}>
                  进入补偿处理
                </Button>
              </Space>
            </div>
            {orders.length > 0 ? (
              <Table
                columns={columns}
                dataSource={orders}
                rowKey="id"
                size="middle"
                pagination={{ pageSize: 8, showSizeChanger: false }}
                scroll={{ x: 1100 }}
                rowClassName={(record) =>
                  record.id === highlightedOrderId ? 'highlighted-order-row' : ''
                }
              />
            ) : (
              <Empty description="该用户暂无购买记录" />
            )}
          </div>
        </>
      )}

      {!searchedUser && !searchError && (
        <div className="page-card">
          <Empty
            description={
              <span>
                请先搜索用户或订单号，即可查看订单和解锁记录
                <br />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  示例：小明爱看书、1234、5678、o202506150001
                </Text>
              </span>
            }
          />
        </div>
      )}
    </div>
  );
};

export default OrderSearch;
