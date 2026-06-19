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
  type: 'chapter_reissue' | 'coin_refund' | 'dispute';
  amount?: number;
  chapterIds?: string[];
  remark: string;
  operator: string;
  createTime: string;
  feedbackTemplate: string;
}

export interface SearchResult {
  user: User;
  recentOrders: Order[];
  unlockRecords: UnlockRecord[];
  readingProgress: ReadingProgress[];
}
