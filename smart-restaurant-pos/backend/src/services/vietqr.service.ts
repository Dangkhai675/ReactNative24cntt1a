import { prisma } from '../config/db';
import { io } from '../server';
import { notifyCashier, notifyTable, SOCKET_EVENTS } from '../socket/roomManager';
import { TableService } from './table.service';

export class VietQRService {
  /**
   * Generates dynamic VietQR image URL using VietQR standard API template
   */
  static generateVietQRUrl(params: {
    bankId: string;
    accountNo: string;
    accountName: string;
    amount: number;
    addInfo: string;
    template?: string;
  }): string {
    const {
      bankId = process.env.VIETQR_BANK_ID || 'MB',
      accountNo = process.env.VIETQR_ACCOUNT_NO || '0987654321',
      accountName = process.env.VIETQR_ACCOUNT_NAME || 'NHA HANG SMART POS',
      amount,
      addInfo,
      template = 'compact2',
    } = params;

    const encodedInfo = encodeURIComponent(addInfo);
    const encodedName = encodeURIComponent(accountName);

    return `https://img.vietqr.io/image/${bankId}-${accountNo}-${template}.png?amount=${amount}&addInfo=${encodedInfo}&accountName=${encodedName}`;
  }

  /**
   * Create Bill for table session and generate dynamic VietQR
   */
  static async createBillForSession(tableId: string, sessionId: string, cashierId?: string) {
    // Fetch all orders for this session
    const orders = await prisma.order.findMany({
      where: {
        tableId,
        sessionId,
        status: { not: 'CANCELLED' },
      },
    });

    if (orders.length === 0) {
      throw new Error('Không tìm thấy đơn hàng nào trong phiên làm việc này');
    }

    const subtotal = orders.reduce((sum, order) => sum + Number(order.totalAmount), 0);
    const vat = subtotal * 0.08; // 8% VAT
    const grandTotal = subtotal + vat;

    const billCode = `BILL-${Date.now().toString().slice(-6)}`;

    // Generate VietQR URL
    const vietqrUrl = this.generateVietQRUrl({
      bankId: process.env.VIETQR_BANK_ID || 'MB',
      accountNo: process.env.VIETQR_ACCOUNT_NO || '0987654321',
      accountName: process.env.VIETQR_ACCOUNT_NAME || 'NHA HANG SMART POS',
      amount: grandTotal,
      addInfo: `Thanh toan ${billCode}`,
    });

    // Create Bill
    const bill = await prisma.bill.create({
      data: {
        tableId,
        sessionId,
        cashierId: cashierId || null,
        billCode,
        subtotal,
        vat,
        grandTotal,
        paymentMethod: 'VIETQR',
        paymentStatus: 'UNPAID',
        vietqrUrl,
      },
      include: {
        table: true,
      },
    });

    // ⚡ REALTIME SYNC: Notify Cashier & Customer Table
    notifyCashier(io, SOCKET_EVENTS.BILL_REQUESTED, bill);
    notifyTable(io, tableId, SOCKET_EVENTS.BILL_REQUESTED, bill);

    return bill;
  }

  /**
   * Confirm Payment & Close Session (Rotate Table QR Token)
   */
  static async confirmPayment(billId: string) {
    const bill = await prisma.bill.update({
      where: { id: billId },
      data: {
        paymentStatus: 'PAID',
        paidAt: new Date(),
      },
    });

    // Close session & reset table token
    await TableService.closeTableSession(bill.tableId, bill.sessionId);

    // ⚡ REALTIME SYNC
    notifyTable(io, bill.tableId, SOCKET_EVENTS.BILL_PAID, bill);
    notifyCashier(io, SOCKET_EVENTS.BILL_PAID, bill);

    return bill;
  }

  static async confirmSePayPayment(billCode: string, transferAmount: number) {
    const result = await prisma.$transaction(async (tx) => {
      const bill = await tx.bill.findUnique({ where: { billCode } });
      if (!bill) return 'not-found' as const;
      if (bill.paymentStatus === 'PAID') return 'already-paid' as const;
      if (bill.paymentStatus !== 'UNPAID' || Math.round(Number(bill.grandTotal)) !== transferAmount) {
        return 'amount-mismatch' as const;
      }

      const updated = await tx.bill.updateMany({
        where: { id: bill.id, paymentStatus: 'UNPAID' },
        data: { paymentStatus: 'PAID', paidAt: new Date() },
      });
      if (updated.count === 0) {
        const current = await tx.bill.findUnique({ where: { id: bill.id } });
        return current?.paymentStatus === 'PAID' ? 'already-paid' as const : 'amount-mismatch' as const;
      }

      const now = new Date();
      const closed = await tx.tableSession.updateMany({
        where: { id: bill.sessionId, status: 'ACTIVE' },
        data: { status: 'COMPLETED', endedAt: now },
      });
      if (closed.count !== 1) {
        throw new Error(`Cannot close active table session for bill ${bill.billCode}`);
      }

      await tx.table.update({
        where: { id: bill.tableId },
        data: {
          status: 'AVAILABLE',
          qrToken: TableService.generateSessionToken(),
        },
      });

      return 'paid' as const;
    });

    if (result === 'paid') {
      const bill = await prisma.bill.findUniqueOrThrow({ where: { billCode } });
      notifyTable(io, bill.tableId, SOCKET_EVENTS.BILL_PAID, bill);
      notifyCashier(io, SOCKET_EVENTS.BILL_PAID, bill);
    }

    return result;
  }
}
