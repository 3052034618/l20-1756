import { contextBridge, ipcRenderer } from 'electron';
import type {
  User,
  Book,
  Chapter,
  Order,
  UnlockRecord,
  ReadingProgress,
  CompensationRecord,
  WorkOrder,
  OrderSearchResult,
} from '../shared/types';

export interface Api {
  searchUser: (keyword: string) => Promise<User | null>;
  searchOrder: (orderId: string) => Promise<OrderSearchResult | null>;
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
    orderId?: string;
    source?: CompensationRecord['source'];
    workOrderId?: string;
  }) => Promise<{ success: boolean; record: CompensationRecord; message: string }>;
  refundCoins: (params: {
    userId: string;
    amount: number;
    orderId?: string;
    operator: string;
    remark: string;
    source?: CompensationRecord['source'];
    workOrderId?: string;
  }) => Promise<{ success: boolean; record: CompensationRecord; message: string }>;
  registerDispute: (params: {
    userId: string;
    orderId?: string;
    remark: string;
    operator: string;
    source?: CompensationRecord['source'];
    workOrderId?: string;
  }) => Promise<{ success: boolean; record: CompensationRecord; message: string }>;
  getCompensationHistory: (userId: string) => Promise<CompensationRecord[]>;
  getAllCompensationRecords: (filters?: {
    userId?: string;
    startTime?: string;
    endTime?: string;
    type?: string;
  }) => Promise<CompensationRecord[]>;
  exportCompensationCsv: (records: CompensationRecord[]) => Promise<string>;
  createWorkOrder: (params: {
    type: WorkOrder['type'];
    priority: WorkOrder['priority'];
    userId: string;
    orderId?: string;
    bookId?: string;
    chapterNo?: number;
    description: string;
    handler?: string;
    feedbackTemplate?: string;
  }) => Promise<WorkOrder>;
  getWorkOrders: (filters?: {
    status?: string;
    type?: string;
    userId?: string;
  }) => Promise<WorkOrder[]>;
  updateWorkOrder: (params: {
    id: string;
    status?: WorkOrder['status'];
    handler?: string;
    feedbackTemplate?: string;
    compensationIds?: string[];
  }) => Promise<WorkOrder | null>;
  getWorkOrderStats: (filters?: { startTime?: string; endTime?: string }) => Promise<{
    byType: { type: string; typeKey: string; count: number; avgDuration: string }[];
    byStatus: { status: string; statusKey: string; count: number; avgDuration: string }[];
    byHandler: { handler: string; count: number; avgDuration: string }[];
    totalCount: number;
    avgDuration: string;
  }>;
}

const api: Api = {
  searchUser: (keyword) => ipcRenderer.invoke('search-user', keyword),
  searchOrder: (orderId) => ipcRenderer.invoke('search-order', orderId),
  getUserOrders: (userId) => ipcRenderer.invoke('get-user-orders', userId),
  getBooks: () => ipcRenderer.invoke('get-books'),
  getBookChapters: (bookId) => ipcRenderer.invoke('get-book-chapters', bookId),
  getUnlockRecords: (userId, bookId) => ipcRenderer.invoke('get-unlock-records', userId, bookId),
  getReadingProgress: (userId) => ipcRenderer.invoke('get-reading-progress', userId),
  reissueChapter: (params) => ipcRenderer.invoke('reissue-chapter', params),
  refundCoins: (params) => ipcRenderer.invoke('refund-coins', params),
  registerDispute: (params) => ipcRenderer.invoke('register-dispute', params),
  getCompensationHistory: (userId) => ipcRenderer.invoke('get-compensation-history', userId),
  getAllCompensationRecords: (filters) => ipcRenderer.invoke('get-all-compensation-records', filters),
  exportCompensationCsv: (records) => ipcRenderer.invoke('export-compensation-csv', records),
  createWorkOrder: (params) => ipcRenderer.invoke('create-work-order', params),
  getWorkOrders: (filters) => ipcRenderer.invoke('get-work-orders', filters),
  updateWorkOrder: (params) => ipcRenderer.invoke('update-work-order', params),
  getWorkOrderStats: (filters) => ipcRenderer.invoke('get-work-order-stats', filters),
};

contextBridge.exposeInMainWorld('api', api);
