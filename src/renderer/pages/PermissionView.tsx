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
  Card,
  Checkbox,
  message,
  Tooltip,
} from 'antd';
import {
  LockOutlined,
  UnlockOutlined,
  GiftOutlined,
  CrownOutlined,
  CaretRightOutlined,
  CheckCircleOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import type { User, Order, Book, Chapter, UnlockRecord, ReadingProgress } from '../../shared/types';

const { Text, Title, Paragraph } = Typography;

interface Props {
  currentUser: User | null;
  currentOrder: Order | null;
  currentBook: Book | null;
  onBookSelect: (book: Book) => void;
  onGoToCompensation: (order?: Order, book?: Book) => void;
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

  const handleBatchCompensate = () => {
    if (!selectedChapterIds.length) {
      message.warning('请先选择要补发的章节');
      return;
    }
    if (selectedBook) {
      onGoToCompensation(currentOrder || undefined, selectedBook);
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
            description={`《${currentOrder.bookTitle}》 ${currentOrder.chapterTitle}，扣费 ${currentOrder.amount} 书币，${currentOrder.payTime}`}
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

            {selectedBook && currentOrder && currentOrder.chapterId && (() => {
              const isUnlocked = unlockedChapterIds.has(currentOrder.chapterId);
              const chapterPaid = currentOrder.payStatus === 'success';
              let diagnose = '';
              let diagType: 'success' | 'warning' | 'error' | 'info' = 'info';
              if (chapterPaid && isUnlocked) {
                diagnose = '订单支付成功且章节已解锁。若读者仍无法阅读，建议其退出账号重新登录或切换网络后重试。';
                diagType = 'success';
              } else if (chapterPaid && !isUnlocked) {
                diagnose = '订单支付成功但章节未解锁，疑似系统解锁延迟或数据异常，建议直接补发该章节权限。';
                diagType = 'warning';
              } else if (!chapterPaid) {
                diagnose = '订单未支付成功（当前状态：' + currentOrder.payStatus + '），建议核实支付流水或引导用户重新支付。';
                diagType = 'error';
              }
              return (
                <Alert
                  style={{ marginBottom: 16 }}
                  type={diagType}
                  showIcon
                  message="智能诊断"
                  description={diagnose}
                />
              );
            })()}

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
                const isSelected = selectedChapterIds.includes(c.id);
                let cls = 'chapter-item ';
                if (isFree) cls += 'free ';
                else if (isUnlocked) cls += 'unlocked ';
                else cls += 'locked ';
                if (isLastRead) cls += 'last-read ';
                if (isSelected) cls += 'selected ';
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
