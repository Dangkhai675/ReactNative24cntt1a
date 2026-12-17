import { Router, Request, Response, NextFunction } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { VietQRService } from '../services/vietqr.service';

const router = Router();

type StaffClaims = JwtPayload & { userId: string; role: string };
type StaffLocals = { staff: StaffClaims };

const requireCashier = (req: Request, res: Response<unknown, StaffLocals>, next: NextFunction) => {
  const secret = process.env.JWT_SECRET;
  const authorization = req.header('Authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';

  if (!secret || secret.length < 32) {
    return res.status(503).json({ error: 'Xác thực nhân viên chưa được cấu hình an toàn' });
  }
  if (!token) {
    return res.status(401).json({ error: 'Cần đăng nhập để thực hiện thao tác này' });
  }

  try {
    const decoded = jwt.verify(token, secret);
    if (typeof decoded === 'string' || typeof decoded.userId !== 'string' || typeof decoded.role !== 'string') {
      return res.status(401).json({ error: 'Token nhân viên không hợp lệ' });
    }
    if (decoded.role !== 'ADMIN' && decoded.role !== 'CASHIER') {
      return res.status(403).json({ error: 'Không có quyền thực hiện thao tác này' });
    }

    res.locals.staff = decoded as StaffClaims;
    return next();
  } catch {
    return res.status(401).json({ error: 'Token nhân viên không hợp lệ hoặc đã hết hạn' });
  }
};

// Create Bill & Dynamic VietQR code
router.post('/bills', requireCashier, async (req: Request, res: Response<unknown, StaffLocals>) => {
  try {
    const { tableId, sessionId } = req.body;
    if (!tableId || !sessionId) {
      return res.status(400).json({ error: 'Thiếu thông tin bàn hoặc phiên làm việc' });
    }

    const bill = await VietQRService.createBillForSession(tableId, sessionId, res.locals.staff.userId);
    return res.status(201).json(bill);
  } catch (error) {
    console.error('Bill creation failed:', error);
    return res.status(500).json({ error: 'Không thể tạo hóa đơn' });
  }
});

// Confirm Bill Payment
router.post('/bills/:id/confirm', requireCashier, async (req: Request, res: Response<unknown, StaffLocals>) => {
  try {
    const { id } = req.params;
    const bill = await VietQRService.confirmPayment(id);
    return res.json(bill);
  } catch (error) {
    console.error('Manual bill confirmation failed:', error);
    return res.status(500).json({ error: 'Không thể xác nhận hóa đơn' });
  }
});

// Generate dynamic VietQR image URL directly
router.get('/generate-qr', (req: Request, res: Response) => {
  try {
    const { amount, addInfo, bankId, accountNo, accountName } = req.query;

    if (!amount || !addInfo) {
      return res.status(400).json({ error: 'Thiếu tham số amount hoặc addInfo' });
    }

    const qrUrl = VietQRService.generateVietQRUrl({
      amount: Number(amount),
      addInfo: String(addInfo),
      bankId: bankId ? String(bankId) : undefined!,
      accountNo: accountNo ? String(accountNo) : undefined!,
      accountName: accountName ? String(accountName) : undefined!,
    });

    return res.json({ vietqrUrl: qrUrl });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
