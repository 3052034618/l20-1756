import { contextBridge, ipcRenderer } from 'electron';
import type {
  User,
  Book,
  Chapter,
  Order,
  UnlockRecord,
  ReadingProgress,
  CompensationRecord,
} from '../shared/types';

export interface Api {
  searchUser: (keyword: string) => Promise<User | null>;
  getUserOrders: (userId: string) => Promise<Order[]>;
  getBooks: () => Promise<Book[]>;
  getBookChapters: (bookId: string) => Promise<Chapter[]>;
  getUnlockRecords: (userId: string, bookId?: string) => Promise<UnlockRecord[]>;
  getReadingProgress: (userId: string) => Promise<ReadingProgress[]>;
  reissueChapter: (params: {
    userId: string;
    bookId: string;
    chapterIds: string[];
    operator: string;
  }) => Promise<{ success: boolean; record: CompensationRecord; message: string }>;
  refundCoins: (params: {
    userId: string;
    amount: number;
    orderId?: string;
    operator: string;
    remark: string;
  }) => Promise<{ success: boolean; record: CompensationRecord; message: string }>;
  registerDispute: (params: {
    userId: string;
    orderId?: string;
    remark: string;
    operator: string;
  }) => Promise<{ success: boolean; record: CompensationRecord; message: string }>;
  getCompensationHistory: (userId: string) => Promise<CompensationRecord[]>;
}

const api: Api = {
  searchUser: (keyword) => ipcRenderer.invoke('search-user', keyword),
  getUserOrders: (userId) => ipcRenderer.invoke('get-user-orders', userId),
  getBooks: () => ipcRenderer.invoke('get-books'),
  getBookChapters: (bookId) => ipcRenderer.invoke('get-book-chapters', bookId),
  getUnlockRecords: (userId, bookId) => ipcRenderer.invoke('get-unlock-records', userId, bookId),
  getReadingProgress: (userId) => ipcRenderer.invoke('get-reading-progress', userId),
  reissueChapter: (params) => ipcRenderer.invoke('reissue-chapter', params),
  refundCoins: (params) => ipcRenderer.invoke('refund-coins', params),
  registerDispute: (params) => ipcRenderer.invoke('register-dispute', params),
  getCompensationHistory: (userId) => ipcRenderer.invoke('get-compensation-history', userId),
};

contextBridge.exposeInMainWorld('api', api);
