import { IpcMain, dialog, BrowserWindow } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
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
import {
  mockUsers,
  mockBooks,
  mockChapters,
  mockOrders,
  mockUnlockRecords,
  mockReadingProgress,
  mockCompensationRecords,
  mockWorkOrders,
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

  ipcMain.handle('search-order', (_event, orderId: string): OrderSearchResult | null => {
    const order = mockOrders.find((o) => o.id === orderId.trim());
    if (!order) return null;
    const user = mockUsers.find((u) => u.id === order.userId);
    if (!user) return null;
    return { user, order };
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
        orderId?: string;
        source?: CompensationRecord['source'];
        workOrderId?: string;
      }
    ): { success: boolean; record: CompensationRecord; message: string } => {
      const book = mockBooks.find((b) => b.id === params.bookId);
      const user = mockUsers.find((u) => u.id === params.userId);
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
        orderId: params.orderId,
        userId: params.userId,
        userName: user?.nickname,
        type: 'chapter_reissue',
        chapterIds: params.chapterIds,
        bookId: params.bookId,
        bookTitle: book?.title,
        chapterTitles: chapters.map((c) => c.title),
        remark: `补发《${book?.title || ''}》第 ${chapterNos.join(',')} 章`,
        operator: params.operator,
        createTime: getCurrentTime(),
        feedbackTemplate: `亲爱的读者，已为您补发《${book?.title || ''}》第 ${chapterNos.join(
          '、'
        )} 章的阅读权限，请您退出账号重新登录或刷新页面后查看。如仍有问题请随时联系我们，感谢您的支持！`,
        source: params.source,
        workOrderId: params.workOrderId,
      };
      mockCompensationRecords.push(record);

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
        source?: CompensationRecord['source'];
        workOrderId?: string;
      }
    ): { success: boolean; record: CompensationRecord; message: string } => {
      const user = mockUsers.find((u) => u.id === params.userId);
      if (user) {
        user.coinBalance += params.amount;
      }

      let order: Order | undefined;
      if (params.orderId) {
        order = mockOrders.find((o) => o.id === params.orderId);
        if (order) {
          order.payStatus = 'refunded';
        }
      }

      const record: CompensationRecord = {
        id: generateId('cmp'),
        orderId: params.orderId,
        userId: params.userId,
        userName: user?.nickname,
        type: 'coin_refund',
        amount: params.amount,
        bookId: order?.bookId,
        bookTitle: order?.bookTitle,
        remark: params.remark || '退书币处理',
        operator: params.operator,
        createTime: getCurrentTime(),
        feedbackTemplate: `亲爱的读者，已为您退回 ${params.amount} 书币，请您前往个人中心查看余额。如有其他疑问请随时联系我们，祝您阅读愉快！`,
        source: params.source,
        workOrderId: params.workOrderId,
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
        source?: CompensationRecord['source'];
        workOrderId?: string;
      }
    ): { success: boolean; record: CompensationRecord; message: string } => {
      const user = mockUsers.find((u) => u.id === params.userId);
      let order: Order | undefined;
      if (params.orderId) {
        order = mockOrders.find((o) => o.id === params.orderId);
      }

      const record: CompensationRecord = {
        id: generateId('cmp'),
        orderId: params.orderId,
        userId: params.userId,
        userName: user?.nickname,
        type: 'dispute',
        bookId: order?.bookId,
        bookTitle: order?.bookTitle,
        remark: params.remark,
        operator: params.operator,
        createTime: getCurrentTime(),
        feedbackTemplate: `亲爱的读者，您反馈的问题我们已经详细登记（单号：${generateId(
          'DIS'
        )}），专员会在 24 小时内与您联系核实处理，请您留意消息通知，感谢您的理解与配合！`,
        source: params.source,
        workOrderId: params.workOrderId,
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

  ipcMain.handle(
    'get-all-compensation-records',
    (
      _event,
      filters?: { userId?: string; startTime?: string; endTime?: string; type?: string }
    ): CompensationRecord[] => {
      let records = [...mockCompensationRecords].sort((a, b) =>
        a.createTime < b.createTime ? 1 : -1
      );
      if (filters?.userId) {
        records = records.filter((r) => r.userId === filters.userId);
      }
      if (filters?.startTime) {
        records = records.filter((r) => r.createTime >= filters.startTime!);
      }
      if (filters?.endTime) {
        records = records.filter((r) => r.createTime <= filters.endTime!);
      }
      if (filters?.type) {
        records = records.filter((r) => r.type === filters.type);
      }
      return records;
    }
  );

  ipcMain.handle('export-compensation-csv', (_event, records: CompensationRecord[]): string => {
    const header = '处理单号,关联订单,关联工单,用户ID,用户昵称,类型,来源,作品,章节,金额(书币),备注,操作员,处理时间,处理结果\n';
    const typeMap: Record<string, string> = {
      chapter_reissue: '补发章节',
      coin_refund: '退回书币',
      dispute: '争议登记',
    };
    const sourceMap: Record<string, string> = {
      order_page: '订单页',
      permission_page: '权限页',
      workorder_page: '工单页',
    };
    const rows = records.map((r) => {
      const chapterInfo = r.chapterTitles?.join('、') || '-';
      const amount = r.amount ?? '-';
      const source = r.source ? (sourceMap[r.source] || r.source) : '-';
      return [
        r.id,
        r.orderId || '-',
        r.workOrderId || '-',
        r.userId,
        r.userName || '-',
        typeMap[r.type] || r.type,
        source,
        r.bookTitle || '-',
        chapterInfo,
        amount,
        `"${(r.remark || '').replace(/"/g, '""')}"`,
        r.operator,
        r.createTime,
        '已完成',
      ].join(',');
    }).join('\n');
    return header + rows;
  });

  ipcMain.handle(
    'create-work-order',
    (
      _event,
      params: {
        type: WorkOrder['type'];
        priority: WorkOrder['priority'];
        userId: string;
        orderId?: string;
        bookId?: string;
        chapterNo?: number;
        description: string;
        handler?: string;
        feedbackTemplate?: string;
      }
    ): WorkOrder => {
      const user = mockUsers.find((u) => u.id === params.userId);
      const order = params.orderId ? mockOrders.find((o) => o.id === params.orderId) : undefined;
      const book = params.bookId ? mockBooks.find((b) => b.id === params.bookId) : undefined;
      const now = getCurrentTime();

      const feedbackByType: Record<string, string> = {
        cant_read: `亲爱的读者，您反馈的"购买后无法阅读"问题我们已收到并正在加急处理，核实后将第一时间为您补发阅读权限，请您留意站内消息通知，感谢您的理解与配合！`,
        child_mispurchase: `亲爱的读者，您反馈的误购问题我们已收到，核实后将尽快为您办理退款，书币将退回至您的账户余额，请您留意到账通知，如有疑问可随时联系我们。`,
        wrong_price: `亲爱的读者，您反馈的章节价格问题我们已收到，正在核实定价信息，确认后将为您调整或补退差额，请您留意站内消息，感谢您的反馈！`,
        other: `亲爱的读者，您反馈的问题我们已收到并已安排专员处理，请留意站内消息通知，感谢您的理解与支持！`,
      };

      const wo: WorkOrder = {
        id: generateId('wo'),
        type: params.type,
        status: 'pending',
        priority: params.priority,
        userId: params.userId,
        userName: user?.nickname,
        orderId: params.orderId,
        bookId: params.bookId,
        bookTitle: book?.title || order?.bookTitle,
        chapterNo: params.chapterNo || order?.chapterNo,
        chapterTitle: order?.chapterTitle,
        description: params.description,
        handler: params.handler,
        createTime: now,
        updateTime: now,
        feedbackTemplate: params.feedbackTemplate || feedbackByType[params.type] || feedbackByType.other,
      };
      mockWorkOrders.push(wo);
      return wo;
    }
  );

  ipcMain.handle('get-work-orders', (_event, filters?: { status?: string; type?: string; userId?: string }): WorkOrder[] => {
    let result = [...mockWorkOrders].sort((a, b) =>
      a.createTime < b.createTime ? 1 : -1
    );
    if (filters?.status) {
      result = result.filter((w) => w.status === filters.status);
    }
    if (filters?.type) {
      result = result.filter((w) => w.type === filters.type);
    }
    if (filters?.userId) {
      result = result.filter((w) => w.userId === filters.userId);
    }
    return result;
  });

  ipcMain.handle(
    'update-work-order',
    (
      _event,
      params: {
        id: string;
        status?: WorkOrder['status'];
        handler?: string;
        feedbackTemplate?: string;
        compensationIds?: string[];
      }
    ): WorkOrder | null => {
      const wo = mockWorkOrders.find((w) => w.id === params.id);
      if (!wo) return null;
      const now = getCurrentTime();
      if (params.status) wo.status = params.status;
      if (params.handler) wo.handler = params.handler;
      if (params.feedbackTemplate) wo.feedbackTemplate = params.feedbackTemplate;
      if (params.compensationIds) wo.compensationIds = params.compensationIds;
      wo.updateTime = now;
      if (params.status === 'resolved' || params.status === 'closed') {
        wo.resolveTime = now;
        if (!wo.feedbackTemplate) {
          const resolvedFeedback: Record<string, string> = {
            cant_read: `亲爱的读者，您反馈的"购买后无法阅读"问题已处理完毕，阅读权限已为您补发，请退出账号重新登录或刷新页面后查看。如仍有问题请随时联系我们，祝您阅读愉快！`,
            child_mispurchase: `亲爱的读者，您反馈的误购问题已处理完毕，书币已退回至您的账户余额，请前往个人中心查看。如有疑问请随时联系我们！`,
            wrong_price: `亲爱的读者，您反馈的章节价格问题已核实处理，差额已补退至您的账户余额，请查看确认。如有其他问题请随时联系我们！`,
            other: `亲爱的读者，您反馈的问题已处理完毕，请查看站内消息了解详情。如有疑问请随时联系我们，感谢您的理解与支持！`,
          };
          wo.feedbackTemplate = resolvedFeedback[wo.type] || resolvedFeedback.other;
        }
      }
      return wo;
    }
  );

  function calcDurationMinutes(start: string, end: string): number {
    const s = new Date(start.replace(' ', 'T')).getTime();
    const e = new Date(end.replace(' ', 'T')).getTime();
    return Math.round((e - s) / 60000);
  }

  function formatDuration(minutes: number): string {
    if (minutes < 60) return `${minutes}分钟`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours < 24) return `${hours}小时${mins > 0 ? mins + '分钟' : ''}`;
    const days = Math.floor(hours / 24);
    const h = hours % 24;
    return `${days}天${h > 0 ? h + '小时' : ''}`;
  }

  ipcMain.handle(
    'get-work-order-stats',
    (_event, filters?: { startTime?: string; endTime?: string }): {
      byType: { type: string; typeKey: string; count: number; avgDuration: string }[];
      byStatus: { status: string; statusKey: string; count: number; avgDuration: string }[];
      byHandler: { handler: string; count: number; avgDuration: string }[];
      totalCount: number;
      avgDuration: string;
    } => {
      let records = [...mockWorkOrders];
      if (filters?.startTime) {
        records = records.filter((w) => w.createTime >= filters.startTime!);
      }
      if (filters?.endTime) {
        records = records.filter((w) => w.createTime <= filters.endTime!);
      }

      const typeMap: Record<string, string> = {
        cant_read: '我买了但看不了',
        child_mispurchase: '孩子误购',
        wrong_price: '章节价格不对',
        other: '其他问题',
      };
      const statusMap: Record<string, string> = {
        pending: '待处理',
        processing: '处理中',
        resolved: '已解决',
        closed: '已关闭',
      };

      type Acc = { count: number; totalDur: number };
      const byTypeMap = new Map<string, Acc>();
      const byStatusMap = new Map<string, Acc>();
      const byHandlerMap = new Map<string, Acc>();
      let totalDur = 0;
      let resolvedCount = 0;

      records.forEach((w) => {
        const dur = w.resolveTime ? calcDurationMinutes(w.createTime, w.resolveTime) : 0;
        if (w.resolveTime) {
          totalDur += dur;
          resolvedCount += 1;
        }

        const t = byTypeMap.get(w.type) || { count: 0, totalDur: 0 };
        t.count += 1;
        if (w.resolveTime) t.totalDur += dur;
        byTypeMap.set(w.type, t);

        const s = byStatusMap.get(w.status) || { count: 0, totalDur: 0 };
        s.count += 1;
        if (w.resolveTime) s.totalDur += dur;
        byStatusMap.set(w.status, s);

        if (w.handler) {
          const h = byHandlerMap.get(w.handler) || { count: 0, totalDur: 0 };
          h.count += 1;
          if (w.resolveTime) h.totalDur += dur;
          byHandlerMap.set(w.handler, h);
        }
      });

      const calcAvg = (acc: Acc) =>
        acc.totalDur > 0 && acc.count > 0 ? formatDuration(Math.round(acc.totalDur / acc.count)) : '-';

      const byType = Array.from(byTypeMap.entries()).map(([k, v]) => ({
        type: typeMap[k] || k,
        typeKey: k,
        count: v.count,
        avgDuration: calcAvg(v),
      }));
      const byStatus = Array.from(byStatusMap.entries()).map(([k, v]) => ({
        status: statusMap[k] || k,
        statusKey: k,
        count: v.count,
        avgDuration: calcAvg(v),
      }));
      const byHandler = Array.from(byHandlerMap.entries()).map(([k, v]) => ({
        handler: k,
        count: v.count,
        avgDuration: calcAvg(v),
      }));

      const avgDuration = resolvedCount > 0 ? formatDuration(Math.round(totalDur / resolvedCount)) : '-';

      return {
        byType,
        byStatus,
        byHandler,
        totalCount: records.length,
        avgDuration,
      };
    }
  );
}
