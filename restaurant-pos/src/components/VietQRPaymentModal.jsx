import React, { useEffect, useState } from 'react';
import {
  X, CheckCircle, Copy, Check, Download, AlertCircle,
  Building2, User, CreditCard, Hash, QrCode, ShieldCheck
} from 'lucide-react';

/**
 * Component Modal thanh toán VietQR động
 * Ngân hàng: Vietcombank (VCB)
 * STK: 9326986694
 * Chủ TK: NGUYEN DANG KHAI
 */
const VietQRPaymentModal = ({
  tableNumber = 1,
  orderId = 'ORD-2410-001',
  amount = 0,
  isOpen = false,
  onClose,
  onSuccess
}) => {
  const [copiedField, setCopiedField] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [qrLoadError, setQrLoadError] = useState(false);
  const [confirmPaid, setConfirmPaid] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setConfirmPaid(false);
      setImgLoaded(false);
      setQrLoadError(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = event => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  // Format số tiền VNĐ chuẩn
  const formattedAmount = new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND'
  }).format(amount).replace('₫', 'đ');

  // Chuẩn hóa nội dung chuyển khoản
  const safeTableNumber = String(tableNumber).padStart(2, '0');
  const safeOrderId = orderId ? String(orderId).replace(/[^a-zA-Z0-9-]/g, '') : `ORD${safeTableNumber}`;
  const transferContent = `BAN${safeTableNumber} ${safeOrderId}`;

  // URL VietQR động theo chuẩn Vietcombank
  const qrUrl = `https://img.vietqr.io/image/VCB-9326986694-compact2.png?amount=${Math.round(amount)}&addInfo=${encodeURIComponent(transferContent)}&accountName=NGUYEN%20DANG%20KHAI`;

  // Hàm sao chép thông tin vào clipboard
  const handleCopy = (text, field) => {
    navigator.clipboard?.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Xác nhận đã thanh toán
  const handleConfirmPaid = async () => {
    if (!confirmPaid) {
      setConfirmPaid(true);
      return;
    }
    setIsProcessing(true);
    try {
      if (onSuccess) {
        await onSuccess({
          tableNumber,
          orderId,
          amount,
          paymentMethod: 'vietqr',
          timestamp: new Date()
        });
      }
      if (onClose) onClose();
    } catch (error) {
      console.error('Lỗi khi xác nhận thanh toán:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-end md:items-center justify-center p-0 md:p-4 bg-[rgba(31,27,22,0.5)] backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md max-h-[92dvh] md:max-h-[calc(100dvh-32px)] bg-white rounded-t-[20px] md:rounded-3xl shadow-2xl overflow-hidden border border-gray-100 animate-scale-up flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header gradient Vietcombank x VietQR */}
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 px-6 py-4 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center font-black text-xl shadow-inner">
                <QrCode className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="font-black text-base tracking-wide flex items-center gap-1.5">
                  Thanh Toán VietQR
                  <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                    VCB 24/7
                  </span>
                </h3>
                <p className="text-xs text-emerald-100">Quét mã bằng mọi App Ngân hàng & Ví</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-all btn-press"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Nội dung thanh toán */}
        <div className="p-4 sm:p-6 space-y-4 flex-1 min-h-0 overflow-y-auto">
          {/* Card số tiền thanh toán */}
          <div className="bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-200 rounded-2xl p-4 text-center">
            <div className="flex items-center justify-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
              <span>BÀN SỐ {safeTableNumber}</span>
              <span>•</span>
              <span>MÃ ĐƠN: {safeOrderId}</span>
            </div>
            <div className="text-2xl font-black text-orange-600 tracking-tight">
              {formattedAmount}
            </div>
            <div className="text-[11px] text-gray-500 mt-1 flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Chuyển khoản chính xác số tiền & nội dung bên dưới
            </div>
          </div>

          {/* Khung hiển thị mã QR VietQR động */}
          <div className="bg-white border-2 border-emerald-500/30 rounded-3xl p-3 shadow-md relative flex flex-col items-center">
            <div className="relative w-64 h-64 max-w-full bg-gray-50 rounded-2xl overflow-hidden flex items-center justify-center border border-gray-100">
              {!imgLoaded && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-50 text-gray-400 gap-2">
                  <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                  <span className="px-3 text-center text-xs font-medium">
                    {qrLoadError ? 'Không tải được mã QR. Vui lòng dùng thông tin chuyển khoản bên dưới.' : 'Đang tạo mã VietQR...'}
                  </span>
                </div>
              )}
              {!qrLoadError && <img
                src={qrUrl}
                alt={`VietQR ${formattedAmount}`}
                className={`w-full h-full object-contain transition-opacity duration-300 ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
                onLoad={() => setImgLoaded(true)}
                onError={() => setQrLoadError(true)}
                loading="lazy"
                decoding="async"
              />}
            </div>
            <p className="text-[11px] text-gray-500 font-semibold mt-2.5 flex items-center gap-1">
              <span>⚡</span> Tự động điền số tiền & nội dung chuyển khoản
            </p>
          </div>

          {/* Chi tiết tài khoản thụ hưởng */}
          <div className="bg-gray-50 rounded-2xl p-3.5 space-y-2.5 border border-gray-100 text-xs">
            {/* Ngân hàng */}
            <div className="flex items-center justify-between">
              <span className="text-gray-500 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-gray-400" /> Ngân hàng:
              </span>
              <span className="font-extrabold text-gray-800">Vietcombank (VCB)</span>
            </div>

            {/* Chủ tài khoản */}
            <div className="flex items-center justify-between">
              <span className="text-gray-500 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-gray-400" /> Chủ tài khoản:
              </span>
              <span className="font-black text-gray-900 tracking-wide">NGUYEN DANG KHAI</span>
            </div>

            {/* Số tài khoản */}
            <div className="flex items-center justify-between pt-1 border-t border-gray-200">
              <span className="text-gray-500 flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-gray-400" /> Số tài khoản:
              </span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-black text-sm text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  9326986694
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('9326986694', 'stk')}
                  className="p-1 hover:bg-gray-200 rounded text-gray-500 transition-colors"
                  title="Sao chép số tài khoản"
                >
                  {copiedField === 'stk' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Nội dung chuyển khoản */}
            <div className="flex items-center justify-between pt-1 border-t border-gray-200">
              <span className="text-gray-500 flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5 text-gray-400" /> Nội dung CK:
              </span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-black text-xs text-orange-700 bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
                  {transferContent}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(transferContent, 'nd')}
                  className="p-1 hover:bg-gray-200 rounded text-gray-500 transition-colors"
                  title="Sao chép nội dung chuyển khoản"
                >
                  {copiedField === 'nd' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer actions */}
        {confirmPaid && (
          <div role="alert" className="px-4 pt-3 text-sm font-semibold text-amber-900 bg-amber-50">
            Vui lòng xác nhận đã kiểm tra giao dịch ngân hàng trước khi ghi nhận thanh toán.
          </div>
        )}
        <div className="p-4 pb-[calc(16px+env(safe-area-inset-bottom))] bg-gray-50 border-t border-gray-100 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 px-4 rounded-xl text-xs font-bold text-gray-600 bg-white border border-gray-200 hover:bg-gray-100 transition-all btn-press"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={handleConfirmPaid}
            disabled={isProcessing}
            className="flex-[2] min-h-11 py-3 px-4 rounded-xl text-sm font-black text-[#1F1B16] bg-[var(--brand)] hover:bg-[#D84F08] transition-all btn-press shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isProcessing ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Đang xử lý...
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4" />
                {confirmPaid ? 'Xác nhận đã nhận tiền' : 'Đã nhận tiền'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default VietQRPaymentModal;
