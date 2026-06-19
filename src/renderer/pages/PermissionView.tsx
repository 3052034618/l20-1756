import React, { useEffect, useState, useMemo } from 'react';
import {
  Empty,
  Select,
  Tag,
  Alert,
  Button,
  Space,
  Typography,
  Divider,
  Checkbox,
  message,
  Tooltip,
  Card,
} from 'antd';
import {
  LockOutlined,
  UnlockOutlined,
  GiftOutlined,
  CrownOutlined,
  CaretRightOutlined,
  CheckCircleOutlined,
  InfoCircleOutlined,
  CopyOutlined,
  WarningOutlined,
  SwapOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import type { User, Order, Book, Chapter, UnlockRecord, ReadingProgress, CompensationRecord } from '../../shared/types';

const { Text, Title, Paragraph } = Typography;

interface DiagnosisResult {
  key: string;
  label: string;
  type: 'success' | 'warning' | 'error' | 'info';
  description: string;
  suggestion: string;
}

interface Props {
  currentUser: User | null;
  currentOrder: Order | null;
  currentBook: Book | null;
  onBookSelect: (book: Book) => void;
  onGoToCompensation: (order?: Order, book?: Book, workOrder?: any, source?: CompensationRecord['source']) => void;
}

const PermissionView: React.FC<Props> = ({
  currentUser,
  currentOrder,
  currentBook,
  onBookSelect,
  onGoToCompensation,
}) => {
  const [books, setBooks] = useState<Book[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [unlockRecords, setUnlockRecords] = useState<UnlockRecord[]>([]);
  const [readingProgress, setReadingProgress] = useState<ReadingProgress[]>([]);
  const [selectedBookId, setSelectedBookId] = useState<string | undefined>(currentBook?.id);
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([]);

  useEffect(() => {
    window.api.getBooks().then(setBooks);
  }, []);

  useEffect(() => {
    if (currentOrder && currentOrder.bookId) {
      setSelectedBookId(currentOrder.bookId);
    } else if (currentBook) {
      setSelectedBookId(currentBook.id);
    }
  }, [currentOrder, currentBook]);

  useEffect(() => {
    if (!currentUser || !selectedBookId) return;
    window.api.getBookChapters(selectedBookId).then(setChapters);
    window.api.getUnlockRecords(currentUser.id, selectedBookId).then(setUnlockRecords);
    window.api.getReadingProgress(currentUser.id).then(setReadingProgress);
  }, [currentUser, selectedBookId]);

  const unlockedChapterIds = useMemo(() => {
    return new Set(unlockRecords.map((r) => r.chapterId));
  }, [unlockRecords]);

  const currentProgress = useMemo(() => {
    return readingProgress.find((p) => p.bookId === selectedBookId);
  }, [readingProgress, selectedBookId]);

  const selectedBook = useMemo(() => {
    return books.find((b) => b.id === selectedBookId);
  }, [books, selectedBookId]);

  const stats = useMemo(() => {
    if (!chapters.length) return null;
    const free = chapters.filter((c) => c.unlockType === 'free').length;
    const unlocked = chapters.filter((c) => unlockedChapterIds.has(c.id)).length;
    const locked = chapters.length - unlocked;
    return { free, unlocked, locked, total: chapters.length };
  }, [chapters, unlockedChapterIds]);

  const diagnosis = useMemo((): DiagnosisResult | null => {
    if (!currentOrder || !selectedBookId) return null;
    const isUnlocked = unlockedChapterIds.has(currentOrder.chapterId);
    const ps = currentOrder.payStatus;
    const isReadingPast = currentProgress && currentProgress.lastReadChapterNo >= currentOrder.chapterNo;
    const isReadingFarPast = currentProgress && currentProgress.lastReadChapterNo > currentOrder.chapterNo + 2;

    if (isReadingFarPast && !isUnlocked) {
      return {
        key: 'wrong_account',
        label: '疑似账号错登',
        type: 'warning',
        description: '读者最后阅读位置远超该订单章节号，但该章节未解锁。极可能读者在另一账号上阅读和购买，当前账号未购买此章节。',
        suggestion: `您好，经核实您当前账号未购买该章节。您可能在另一账号上进行了购买，建议您：\n1. 检查是否有其他注册手机号/第三方登录\n2. 切换到购买时使用的账号查看\n如确认是同一账号购买，请提供订单号我们进一步核实。`,
      };
    }
    if (ps === 'success' && isUnlocked) {
      return {
        key: 'ok_unlocked',
        label: '支付成功 + 章节已解锁',
        type: 'success',
        description: '订单支付成功，章节解锁记录正常。读者反馈"看不了"可能由以下原因导致：',
        suggestion: `您好，核实到您的订单（${currentOrder.id}）支付成功且章节已正常解锁，建议您尝试以下操作：\n1. 退出账号重新登录\n2. 切换网络（WiFi/4G）后刷新\n3. 清除App缓存后重新打开\n如仍有问题请再次联系我们！`,
      };
    }
    if (ps === 'success' && !isUnlocked) {
      if (isReadingPast) {
        return {
          key: 'wrong_account',
          label: '疑似账号错登',
          type: 'warning',
          description: '读者最后阅读位置达到或超过该章节号，但章节未解锁。可能读者在另一账号上阅读和购买，当前账号未购买。',
          suggestion: `您好，经核实您当前账号未购买该章节。您可能在另一账号上进行了购买，建议您：\n1. 检查是否有其他注册手机号/第三方登录\n2. 切换到购买时使用的账号查看\n如确认是同一账号购买，请提供订单号我们进一步核实。`,
        };
      }
      return {
        key: 'paid_locked',
        label: '支付成功但章节未解锁',
        type: 'warning',
        description: '订单已扣款成功，但章节解锁记录缺失，疑似系统延迟或数据同步异常。',
        suggestion: `您好，经核实您的订单（${currentOrder.id}）已支付成功但章节未能自动解锁，我们将立即为您补发该章节权限，请稍后重新登录查看。给您带来不便深表歉意！`,
      };
    }
    if (ps === 'pending') {
      return {
        key: 'pending',
        label: '支付处理中',
        type: 'info',
        description: '订单支付状态为"处理中"，支付结果尚未确认，可能为网络延迟或银行处理中。',
        suggestion: `您好，您的订单（${currentOrder.id}）支付正在处理中，通常5-15分钟内会出结果。请稍后再查看，如超时仍未到账请联系我们。`,
      };
    }
    if (ps === 'failed') {
      return {
        key: 'failed',
        label: '支付失败',
        type: 'error',
        description: '订单支付失败，扣款未成功，因此章节未解锁。',
        suggestion: `您好，您的订单（${currentOrder.id}）支付未成功，章节暂未解锁。建议您检查支付方式后重新购买，如确认已扣款请提供支付截图，我们将尽快核实处理。`,
      };
    }
    if (ps === 'refunded') {
      return {
        key: 'refunded',
        label: '已退款',
        type: 'info',
        description: '该订单已退款，章节权限已收回。',
        suggestion: `您好，该订单（${currentOrder.id}）已为您办理退款，书币已退回账户余额。如需重新阅读，可使用书币重新购买该章节。`,
      };
    }
    if (isReadingPast && !isUnlocked) {
      return {
        key: 'wrong_account',
        label: '疑似账号错登',
        type: 'warning',
        description: '读者最后阅读位置超过该章节号，但该章节未解锁。可能读者使用了另一个账号阅读，当前账号未购买。',
        suggestion: `您好，经核实您当前账号未购买该章节。您可能在另一账号上进行了购买，建议您：\n1. 检查是否有其他注册手机号/第三方登录\n2. 切换到购买时使用的账号查看\n如确认是同一账号购买，请提供订单号我们进一步核实。`,
      };
    }
    return null;
  }, [currentOrder, selectedBookId, unlockedChapterIds, currentProgress]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(
      () => message.success('建议回复已复制到剪贴板'),
      () => message.error('复制失败，请手动选择复制')
    );
  };

  const handleBatchCompensate = () => {
    if (!selectedChapterIds.length) {
      message.warning('请先选择要补发的章节');
      return;
    }
    if (selectedBook) {
      onGoToCompensation(currentOrder || undefined, selectedBook, undefined, 'permission_page');
    }
  };

  const toggleChapter = (id: string) => {
    setSelectedChapterIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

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
            <div className="stat-label">书币余额</div>
          </div>
        </div>
      </div>

      <div className="page-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div className="page-title" style={{ marginBottom: 0 }}>
            作品选择
          </div>
          <Select
            style={{ width: 320 }}
            placeholder="选择要查看的作品"
            value={selectedBookId}
            onChange={(v) => {
              setSelectedBookId(v);
              const b = books.find((x) => x.id === v);
              if (b) onBookSelect(b);
              setSelectedChapterIds([]);
            }}
            options={books.map((b) => ({
              value: b.id,
              label: `${b.title}（${b.author}）`,
            }))}
          />
        </div>

        {currentOrder && (
          <Alert
            style={{ marginBottom: 16 }}
            type="info"
            showIcon
            message={`当前关联订单：${currentOrder.id}`}
            description={`《${currentOrder.bookTitle}》${currentOrder.chapterTitle}，扣费 ${currentOrder.amount} 书币，${currentOrder.payTime}`}
          />
        )}

        {!selectedBookId && <Empty description="请选择一部作品以查看章节解锁情况" />}

        {selectedBookId && (
          <>
            {currentProgress && (
              <div className="read-progress-bar">
                <CaretRightOutlined style={{ color: '#fa8c16', fontSize: 18 }} />
                <div>
                  <strong>最后阅读到第 {currentProgress.lastReadChapterNo} 章</strong>
                  &nbsp;&nbsp;第 {currentProgress.lastReadPage} 页
                  &nbsp;&nbsp;·&nbsp;&nbsp;阅读时间：{currentProgress.lastReadTime}
                </div>
                <Tooltip title="此位置之前的章节通常已被用户浏览，问题常出现在此位置前后">
                  <InfoCircleOutlined style={{ color: '#fa8c16', marginLeft: 'auto' }} />
                </Tooltip>
              </div>
            )}

            {stats && (
              <Space size={16} style={{ marginBottom: 16 }}>
                <Tag color="green" icon={<CheckCircleOutlined />}>
                  免费章节 {stats.free}
                </Tag>
                <Tag color="blue" icon={<UnlockOutlined />}>
                  已解锁 {stats.unlocked}
                </Tag>
                <Tag color="default" icon={<LockOutlined />}>
                  未解锁 {stats.locked}
                </Tag>
                <Tag color="purple" icon={<CrownOutlined />}>
                  共 {stats.total} 章
                </Tag>
              </Space>
            )}

            {diagnosis && (
              <div style={{ marginBottom: 16 }}>
                <Alert
                  type={diagnosis.type}
                  showIcon
                  style={{ marginBottom: 0 }}
                  message={
                    <span>
                      <strong>核对结论：{diagnosis.label}</strong>
                      {diagnosis.type === 'warning' && <WarningOutlined style={{ marginLeft: 8 }} />}
                    </span>
                  }
                  description={diagnosis.description}
                />
                <div
                  style={{
                    background: diagnosis.type === 'success' ? '#f6ffed' :
                      diagnosis.type === 'warning' ? '#fffbe6' :
                      diagnosis.type === 'error' ? '#fff2f0' : '#e6f4ff',
                    border: `1px solid ${
                      diagnosis.type === 'success' ? '#b7eb8f' :
                      diagnosis.type === 'warning' ? '#ffe58f' :
                      diagnosis.type === 'error' ? '#ffccc7' : '#91caff'
                    }`,
                    borderTop: 'none',
                    borderRadius: '0 0 8px 8px',
                    padding: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <Text type="secondary" style={{ fontSize: 12 }}>建议回复（可一键复制）：</Text>
                      <div style={{ marginTop: 6, fontSize: 13, lineHeight: 1.8, whiteSpace: 'pre-wrap' }}>
                        {diagnosis.suggestion}
                      </div>
                    </div>
                    <Button
                      size="small"
                      icon={<CopyOutlined />}
                      onClick={() => copyToClipboard(diagnosis.suggestion)}
                      style={{ flexShrink: 0, marginLeft: 12 }}
                    >
                      复制
                    </Button>
                  </div>
                  {(diagnosis.key === 'paid_locked' || diagnosis.key === 'failed') && (
                    <div style={{ marginTop: 10 }}>
                      <Button
                        type="primary"
                        size="small"
                        icon={<GiftOutlined />}
                        onClick={() => onGoToCompensation(currentOrder || undefined, selectedBook, undefined, 'permission_page')}
                      >
                        前往补偿处理
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            <Divider orientation="left" plain>
              章节列表（单击多选，可批量补发）
            </Divider>

            <div style={{ marginBottom: 12 }}>
              <Space>
                <Button
                  type="primary"
                  icon={<GiftOutlined />}
                  disabled={!selectedChapterIds.length}
                  onClick={handleBatchCompensate}
                >
                  补发选中章节（{selectedChapterIds.length}）
                </Button>
                <Button
                  onClick={() => {
                    const locked = chapters
                      .filter((c) => !unlockedChapterIds.has(c.id) && c.unlockType !== 'free')
                      .map((c) => c.id);
                    setSelectedChapterIds(locked);
                  }}
                >
                  选中所有未解锁
                </Button>
                <Button onClick={() => setSelectedChapterIds([])}>清空选择</Button>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  已选 {selectedChapterIds.length} 个章节
                </Text>
              </Space>
            </div>

            <div className="chapter-grid">
              {chapters.map((c) => {
                const isUnlocked = unlockedChapterIds.has(c.id);
                const isFree = c.unlockType === 'free';
                const isLastRead = currentProgress && currentProgress.lastReadChapterId === c.id;
                const isOrderChapter = currentOrder && c.id === currentOrder.chapterId;
                const isSelected = selectedChapterIds.includes(c.id);
                let cls = 'chapter-item ';
                if (isFree) cls += 'free ';
                else if (isUnlocked) cls += 'unlocked ';
                else cls += 'locked ';
                if (isLastRead) cls += 'last-read ';
                if (isSelected) cls += 'selected ';
                if (isOrderChapter) cls += 'order-chapter ';
                return (
                  <div
                    key={c.id}
                    className={cls}
                    onClick={() => {
                      if (!isFree && !isUnlocked) toggleChapter(c.id);
                    }}
                  >
                    {isFree && (
                      <span className="chapter-tag tag-free">免费</span>
                    )}
                    {!isFree && c.unlockType === 'vip' && (
                      <span className="chapter-tag tag-vip">VIP</span>
                    )}
                    {!isFree && !isUnlocked && (
                      <span className="chapter-tag tag-locked">未解锁</span>
                    )}
                    {isOrderChapter && (
                      <span className="chapter-tag tag-order">当前订单</span>
                    )}
                    <div className="chapter-no">
                      {isLastRead && <CaretRightOutlined style={{ color: '#fa8c16' }} />} 第{' '}
                      {c.chapterNo} 章
                    </div>
                    <div className="chapter-title">{c.title}</div>
                    <div style={{ marginTop: 6, fontSize: 11, color: '#999' }}>
                      {isFree ? '免费' : `${c.price} 书币`}
                      {isUnlocked && !isFree && (
                        <span style={{ color: '#1677ff', marginLeft: 6 }}>✓ 已解锁</span>
                      )}
                    </div>
                    {!isFree && !isUnlocked && (
                      <Checkbox
                        checked={isSelected}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleChapter(c.id)}
                        style={{ marginTop: 4 }}
                      >
                        选择补发
                      </Checkbox>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default PermissionView;
