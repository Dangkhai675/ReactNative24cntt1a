import { createHmac, timingSafeEqual } from 'crypto';
import { Router, Request, Response } from 'express';
import express from 'express';
import { VietQRService } from '../services/vietqr.service';

const router = Router();

router.post('/', express.raw({ type: 'application/json', limit: '64kb' }), async (req: Request, res: Response) => {
  const secret = process.env.SEPAY_WEBHOOK_SECRET;
  if (!secret || secret.length < 32) {
    return res.status(503).json({ success: false, error: 'SePay webhook chưa được cấu hình an toàn' });
  }

  const rawBody = req.body;
  const timestampHeader = req.header('X-SePay-Timestamp') || '';
  const signature = req.header('X-SePay-Signature') || '';
  const timestamp = Number(timestampHeader);

  if (
    !Buffer.isBuffer(rawBody)
    || !Number.isInteger(timestamp)
    || Math.abs(Math.floor(Date.now() / 1000) - timestamp) > 300
    || !/^sha256=[a-f0-9]{64}$/i.test(signature)
  ) {
    return res.status(401).json({ success: false, error: 'Webhook SePay không hợp lệ hoặc đã hết hạn' });
  }

  const expected = `sha256=${createHmac('sha256', secret).update(`${timestamp}.${rawBody.toString('utf8')}`).digest('hex')}`;
  const actualBytes = Buffer.from(signature);
  const expectedBytes = Buffer.from(expected);
  if (actualBytes.length !== expectedBytes.length || !timingSafeEqual(actualBytes, expectedBytes)) {
    return res.status(401).json({ success: false, error: 'Chữ ký webhook SePay không hợp lệ' });
  }

  let payload: {
    accountNumber?: unknown;
    content?: unknown;
    transferType?: unknown;
    transferAmount?: unknown;
  };
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return res.status(400).json({ success: false, error: 'Payload webhook không phải JSON hợp lệ' });
  }

  if (payload.transferType !== 'in') {
    return res.status(200).json({ success: true, ignored: true });
  }

  const configuredAccount = process.env.VIETQR_ACCOUNT_NO;
  if (!configuredAccount || payload.accountNumber !== configuredAccount) {
    return res.status(200).json({ success: false, error: 'Tài khoản nhận tiền không khớp cấu hình' });
  }

  const content = typeof payload.content === 'string' ? payload.content : '';
  const billCode = content.match(/\bBILL-[A-Z0-9-]+\b/i)?.[0]?.toUpperCase();
  const transferAmount = Number(payload.transferAmount);
  if (!billCode || !Number.isSafeInteger(transferAmount) || transferAmount <= 0) {
    return res.status(200).json({ success: false, error: 'Không tìm thấy mã hóa đơn hoặc số tiền hợp lệ' });
  }

  try {
    const result = await VietQRService.confirmSePayPayment(billCode, transferAmount);
    if (result === 'not-found' || result === 'amount-mismatch') {
      return res.status(200).json({ success: false, error: 'Không tìm thấy hóa đơn khớp mã và số tiền' });
    }

    return res.status(200).json({ success: true, duplicate: result === 'already-paid' });
  } catch (error) {
    console.error('SePay webhook processing failed:', error);
    return res.status(500).json({ success: false, error: 'Không thể cập nhật trạng thái thanh toán' });
  }
});

export default router;
