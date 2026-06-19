import React, { useState } from 'react';
import { Layout, Menu } from 'antd';
import {
  SearchOutlined,
  BookOutlined,
  GiftOutlined,
  CustomerServiceOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import OrderSearch from './pages/OrderSearch';
import PermissionView from './pages/PermissionView';
import CompensationPage from './pages/CompensationPage';
import WorkOrderPanel from './pages/WorkOrderPanel';
import type { User, Order, Book } from '../shared/types';

const { Header, Sider, Content } = Layout;

type PageKey = 'orders' | 'permission' | 'compensation' | 'workorders';

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<PageKey>('orders');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null);
  const [currentBook, setCurrentBook] = useState<Book | null>(null);
  const [operator] = useState('客服小王');

  const handleUserSelected = (user: User) => {
    setCurrentUser(user);
  };

  const handleOrderClick = (order: Order) => {
    setCurrentOrder(order);
    setCurrentPage('permission');
  };

  const handleBookSelect = (book: Book) => {
    setCurrentBook(book);
  };

  const handleGoToCompensation = (order?: Order, book?: Book) => {
    if (order) setCurrentOrder(order);
    if (book) setCurrentBook(book);
    setCurrentPage('compensation');
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'orders':
        return (
          <OrderSearch
            onUserSelected={handleUserSelected}
            onOrderClick={handleOrderClick}
            currentUser={currentUser}
            currentOrder={currentOrder}
            onGoToCompensation={handleGoToCompensation}
          />
        );
      case 'permission':
        return (
          <PermissionView
            currentUser={currentUser}
            currentOrder={currentOrder}
            currentBook={currentBook}
            onBookSelect={handleBookSelect}
            onGoToCompensation={handleGoToCompensation}
          />
        );
      case 'compensation':
        return (
          <CompensationPage
            currentUser={currentUser}
            currentOrder={currentOrder}
            currentBook={currentBook}
            operator={operator}
          />
        );
      case 'workorders':
        return (
          <WorkOrderPanel
            currentUser={currentUser}
            currentOrder={currentOrder}
            currentBook={currentBook}
            operator={operator}
            onUserSelected={handleUserSelected}
            onGoToCompensation={handleGoToCompensation}
          />
        );
      default:
        return null;
    }
  };

  return (
    <Layout className="app-layout">
      <Sider className="app-sider" width={200}>
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            fontSize: 15,
            fontWeight: 600,
            borderBottom: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <CustomerServiceOutlined style={{ marginRight: 8 }} />
          解锁核对工具
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[currentPage]}
          onClick={({ key }) => setCurrentPage(key as PageKey)}
          items={[
            {
              key: 'orders',
              icon: <SearchOutlined />,
              label: '订单查询',
            },
            {
              key: 'permission',
              icon: <BookOutlined />,
              label: '阅读权限',
            },
            {
              key: 'compensation',
              icon: <GiftOutlined />,
              label: '补偿处理',
            },
            {
              key: 'workorders',
              icon: <FileTextOutlined />,
              label: '售后工单',
            },
          ]}
        />
      </Sider>
      <Layout>
        <Header className="app-header">
          <div className="app-title">
            {currentPage === 'orders' && '订单查询'}
            {currentPage === 'permission' && '阅读权限'}
            {currentPage === 'compensation' && '补偿处理'}
            {currentPage === 'workorders' && '售后工单'}
          </div>
          <div className="app-operator">
            当前操作员：<strong>{operator}</strong>
            {currentUser && (
              <span style={{ marginLeft: 20, color: '#1677ff' }}>
                当前用户：{currentUser.nickname}
              </span>
            )}
            {currentOrder && (
              <span style={{ marginLeft: 16, color: '#fa8c16', fontSize: 12 }}>
                关联订单：{currentOrder.id}
              </span>
            )}
          </div>
        </Header>
        <Content className="app-content">{renderPage()}</Content>
      </Layout>
    </Layout>
  );
};

export default App;
