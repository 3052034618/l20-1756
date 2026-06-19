import React, { useState } from 'react';
import {
  Input,
  Button,
  Table,
  Tag,
  Space,
  Empty,
  Alert,
  Tooltip,
  Typography,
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
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { User, Order, Book, ReadingProgress } from '../../shared/types';

const { Text } = Typography;

interface Props {
  onUserSelected: (user: User) => void;
  onOrderClick: (order: Order) => void;
  currentUser: User | null;
  onGoToCompensation: (order?: Order, book?: Book) => void;
}

const OrderSearch: React.FC<Props> = ({
  onUserSelected,
  onOrderClick,
  currentUser,
  onGoToCompensation,
}) => {
  const [keyword, setKeyword] = useState('');
  const [searchedUser, setSearchedUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const handleSearch = async () => {
    if (!keyword.trim()) {
      setSearchError('请输入用户昵称、手机号后四位或订单号');
      return;
    }
    setLoading(true);
    setSearchError(null);
    try {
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
      render: (v) => <Text code>{v}</Text>,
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
            onClick={() => onOrderClick(record)}
          >
            查看权限
          </Button>
          <Button
            type="link"
            size="small"
            icon={<GiftOutlined />}
            onClick={() => onGoToCompensation(record)}
          >
            去补偿
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="page-card" style={{ marginBottom: 16 }}>
        <div className="page-title">用户搜索</div>
        <Space.Compact style={{ width: '100%', maxWidth: 600 }}>
          <Input
            size="large"
            placeholder="请输入用户昵称 / 手机号后四位 / 用户ID / 订单号"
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
        {searchError && (
          <Alert
            style={{ marginTop: 12, maxWidth: 600 }}
            type="warning"
            showIcon
            message={searchError}
            description="可尝试使用以下示例：小明爱看书 / 1234 / 5678 / 漫迷老王"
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

          <div className="page-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <div className="page-title" style={{ marginBottom: 0 }}>
                最近解锁记录
              </div>
              <Space>
                <Button icon={<GiftOutlined />} onClick={() => onGoToCompensation()}>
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
                请先搜索用户，即可查看订单和解锁记录
                <br />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  示例关键词：小明爱看书、1234、5678、夜色如墨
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
