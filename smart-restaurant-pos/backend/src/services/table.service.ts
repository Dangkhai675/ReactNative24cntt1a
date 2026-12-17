import crypto from 'crypto';
import { prisma } from '../config/db';

export class TableService {
  /**
   * Generates dynamic QR token for a table session
   */
  static generateSessionToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Open a table & create a active session with secure QR token
   */
  static async openTableSession(tableId: string) {
    const sessionToken = this.generateSessionToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 12 * 60 * 60 * 1000);

    return prisma.$transaction(async (tx) => {
      const activeSession = await tx.tableSession.findFirst({
        where: { tableId, status: 'ACTIVE' },
      });

      if (activeSession && activeSession.expiresAt > now) {
        throw new Error('Bàn đã có phiên gọi món đang hoạt động');
      }

      if (activeSession) {
        await tx.tableSession.update({
          where: { id: activeSession.id },
          data: { status: 'CANCELLED', endedAt: now },
        });
      }

      const table = await tx.table.update({
        where: { id: tableId },
        data: {
          qrToken: sessionToken,
          status: 'OCCUPIED',
        },
      });

      const session = await tx.tableSession.create({
        data: {
          tableId,
          sessionToken,
          status: 'ACTIVE',
          expiresAt,
        },
      });

      return { table, session };
    });
  }

  /**
   * Verify QR Token scanned by customer
   */
  static async verifySessionToken(token: string) {
    const session = await prisma.tableSession.findUnique({
      where: { sessionToken: token },
      include: {
        table: true,
      },
    });

    if (!session || session.status !== 'ACTIVE') {
      return { valid: false, message: 'Phiên gọi món đã hết hạn hoặc mã QR không hợp lệ' };
    }

    if (session.expiresAt <= new Date()) {
      const now = new Date();
      await prisma.$transaction([
        prisma.tableSession.update({
          where: { id: session.id },
          data: { status: 'CANCELLED', endedAt: now },
        }),
        prisma.table.updateMany({
          where: { id: session.tableId, qrToken: token },
          data: { qrToken: this.generateSessionToken() },
        }),
      ]);
      return { valid: false, message: 'Phiên gọi món đã hết hạn hoặc mã QR không hợp lệ' };
    }

    return { valid: true, session, table: session.table };
  }

  /**
   * Close session after bill payment
   */
  static async closeTableSession(tableId: string, sessionId: string) {
    const newQrToken = this.generateSessionToken();
    const now = new Date();

    return prisma.$transaction(async (tx) => {
      await tx.tableSession.update({
        where: { id: sessionId },
        data: {
          status: 'COMPLETED',
          endedAt: now,
        },
      });

      return tx.table.update({
        where: { id: tableId },
        data: {
          status: 'AVAILABLE',
          qrToken: newQrToken,
        },
      });
    });
  }
}
