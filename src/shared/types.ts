export interface User {
  id: string;
  nickname: string;
  phoneLast4: string;
  avatar?: string;
  registerTime: string;
  vipLevel: number;
  coinBalance: number;
}

export interface Book {
  id: string;
  title: string;
  cover?: string;
  author: string;
  category: string;
  totalChapters: number;
}

export interface Chapter {
  id: string;
  bookId: string;
  chapterNo: number;
  title: string;
  price: number;
  unlockType: 'free' | 'paid' | 'vip';
}

export interface Order {
  id: string;
  userId: string;
  bookId: string;
  chapterId: string;
  chapterNo: number;
  bookTitle: string;
  chapterTitle: string;
  amount: number;
  payTime: string;
  payStatus: 'success' | 'pending' | 'failed' | 'refunded';
  payMethod: 'coin' | 'wechat' | 'alipay';
  orderType: 'chapter' | 'book' | 'vip';
}

export interface UnlockRecord {
  userId: string;
  bookId: string;
  chapterId: string;
  unlockTime: string;
  source: 'purchase' | 'compensation' | 'vip' | 'promotion' | 'free';
}

export interface ReadingProgress {
  userId: string;
  bookId: string;
  lastReadChapterId: string;
  lastReadChapterNo: number;
  lastReadTime: string;
  lastReadPage: number;
}

export interface CompensationRecord {
  id: string;
  orderId?: string;
  userId: string;
  userName?: string;
  type: 'chapter_reissue' | 'coin_refund' | 'dispute';
  amount?: number;
  chapterIds?: string[];
  bookId?: string;
  bookTitle?: string;
  chapterTitles?: string[];
  remark: string;
  operator: string;
  createTime: string;
  feedbackTemplate: string;
  source?: 'order_page' | 'permission_page' | 'workorder_page';
  workOrderId?: string;
}

export interface WorkOrder {
  id: string;
  type: 'cant_read' | 'child_mispurchase' | 'wrong_price' | 'other';
  status: 'pending' | 'processing' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high';
  userId: string;
  userName?: string;
  orderId?: string;
  bookId?: string;
  bookTitle?: string;
  chapterNo?: number;
  chapterTitle?: string;
  description: string;
  handler?: string;
  createTime: string;
  updateTime?: string;
  resolveTime?: string;
  feedbackTemplate?: string;
  compensationIds?: string[];
}

export interface SearchResult {
  user: User;
  recentOrders: Order[];
  unlockRecords: UnlockRecord[];
  readingProgress: ReadingProgress[];
}

export interface OrderSearchResult {
  user: User;
  order: Order;
}
