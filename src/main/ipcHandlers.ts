import { IpcMain } from 'electron';
import type {
  User,
  Book,
  Chapter,
  Order,
  UnlockRecord,
  ReadingProgress,
  CompensationRecord,
} from '../shared/types';
import {
  mockUsers,
  mockBooks,
  mockChapters,
  mockOrders,
  mockUnlockRecords,
  mockReadingProgress,
  mockCompensationRecords,
} from './mockData';

function generateId(prefix: string): string {
  return `${prefix}${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

function getCurrentTime(): string {
  const d = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function registerIpcHandlers(ipcMain: IpcMain) {
  ipcMain.handle('search-user', (_event, keyword: string): User | null => {
    const kw = keyword.trim().toLowerCase();
    if (!kw) return null;
    const user = mockUsers.find(
      (u) =>
        u.nickname.toLowerCase().includes(kw) ||
        u.phoneLast4.includes(kw) ||
        u.id.toLowerCase() === kw
    );
    return user || null;
  });

  ipcMain.handle('get-user-orders', (_event, userId: string): Order[] => {
    return mockOrders
      .filter((o) => o.userId === userId)
      .sort((a, b) => (a.payTime < b.payTime ? 1 : -1));
  });

  ipcMain.handle('get-books', (): Book[] => {
    return mockBooks;
  });

  ipcMain.handle('get-book-chapters', (_event, bookId: string): Chapter[] => {
    return mockChapters.filter((c) => c.bookId === bookId).sort((a, b) => a.chapterNo - b.chapterNo);
  });

  ipcMain.handle(
    'get-unlock-records',
    (_event, userId: string, bookId?: string): UnlockRecord[] => {
      return mockUnlockRecords.filter(
        (r) => r.userId === userId && (!bookId || r.bookId === bookId)
      );
    }
  );

  ipcMain.handle('get-reading-progress', (_event, userId: string): ReadingProgress[] => {
    return mockReadingProgress.filter((p) => p.userId === userId);
  });

  ipcMain.handle(
    'reissue-chapter',
    (
      _event,
      params: {
        userId: string;
        bookId: string;
        chapterIds: string[];
        operator: string;
      }
    ): { success: boolean; record: CompensationRecord; message: string } => {
      const book = mockBooks.find((b) => b.id === params.bookId);
      const chapters = mockChapters.filter((c) => params.chapterIds.includes(c.id));
      const chapterNos = chapters.map((c) => c.chapterNo).sort((a, b) => a - b);

      chapters.forEach((c) => {
        const exists = mockUnlockRecords.find(
          (r) => r.userId === params.userId && r.chapterId === c.id
        );
        if (!exists) {
          mockUnlockRecords.push({
            userId: params.userId,
            bookId: c.bookId,
            chapterId: c.id,
            unlockTime: getCurrentTime(),
            source: 'compensation',
          });
        }
      });

      const record: CompensationRecord = {
        id: generateId('cmp'),
        userId: params.userId,
        type: 'chapter_reissue',
        chapterIds: params.chapterIds,
        remark: `补发《${book?.title || ''}》第 ${chapterNos.join(',')} 章`,
        operator: params.operator,
        createTime: getCurrentTime(),
        feedbackTemplate: `亲爱的读者，已为您补发《${book?.title || ''}》第 ${chapterNos.join(
          '、'
        )} 章的阅读权限，请您退出账号重新登录或刷新页面后查看。如仍有问题请随时联系我们，感谢您的支持！`,
      };
      mockCompensationRecords.push(record);

      const user = mockUsers.find((u) => u.id === params.userId);
      if (user) {
        // update mock
      }

      return {
        success: true,
        record,
        message: `已成功补发 ${params.chapterIds.length} 个章节`,
      };
    }
  );

  ipcMain.handle(
    'refund-coins',
    (
      _event,
      params: {
        userId: string;
        amount: number;
        orderId?: string;
        operator: string;
        remark: string;
      }
    ): { success: boolean; record: CompensationRecord; message: string } => {
      const user = mockUsers.find((u) => u.id === params.userId);
      if (user) {
        user.coinBalance += params.amount;
      }

      if (params.orderId) {
        const order = mockOrders.find((o) => o.id === params.orderId);
        if (order) {
          order.payStatus = 'refunded';
        }
      }

      const record: CompensationRecord = {
        id: generateId('cmp'),
        orderId: params.orderId,
        userId: params.userId,
        type: 'coin_refund',
        amount: params.amount,
        remark: params.remark || '退书币处理',
        operator: params.operator,
        createTime: getCurrentTime(),
        feedbackTemplate: `亲爱的读者，已为您退回 ${params.amount} 书币，请您前往个人中心查看余额。如有其他疑问请随时联系我们，祝您阅读愉快！`,
      };
      mockCompensationRecords.push(record);

      return {
        success: true,
        record,
        message: `已成功退回 ${params.amount} 书币`,
      };
    }
  );

  ipcMain.handle(
    'register-dispute',
    (
      _event,
      params: {
        userId: string;
        orderId?: string;
        remark: string;
        operator: string;
      }
    ): { success: boolean; record: CompensationRecord; message: string } => {
      const record: CompensationRecord = {
        id: generateId('cmp'),
        orderId: params.orderId,
        userId: params.userId,
        type: 'dispute',
        remark: params.remark,
        operator: params.operator,
        createTime: getCurrentTime(),
        feedbackTemplate: `亲爱的读者，您反馈的问题我们已经详细登记（单号：${generateId(
          'DIS'
        )}），专员会在 24 小时内与您联系核实处理，请您留意消息通知，感谢您的理解与配合！`,
      };
      mockCompensationRecords.push(record);

      return {
        success: true,
        record,
        message: '争议已登记',
      };
    }
  );

  ipcMain.handle(
    'get-compensation-history',
    (_event, userId: string): CompensationRecord[] => {
      return mockCompensationRecords
        .filter((r) => r.userId === userId)
        .sort((a, b) => (a.createTime < b.createTime ? 1 : -1));
    }
  );
}
