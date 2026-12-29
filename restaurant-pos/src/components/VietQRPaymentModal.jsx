import React, { useEffect, useState } from 'react';
import {
  X, CheckCircle, Copy, Check, Building2, User, CreditCard, Hash,
  QrCode, ShieldCheck, Clock, RefreshCw, Heart
} from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';

const QR_EXPIRE_SECONDS = 600; // 10 phút

const resolveBankCode = (bankName = '') => {
  const upper = String(bankName).toUpperCase();
  if (upper.includes('VCB') || upper.includes('VIETCOMBANK')) return 'VCB';
  if (upper.includes('MB')) return 'MB';
  if (upper.includes('TCB') || upper.includes('TECHCOM')) return 'TCB';
  if (upper.includes('ACB')) return 'ACB';
  if (upper.includes('BIDV')) return 'BIDV';
  if (upper.includes('VIETIN') || upper.includes('CTG')) return 'ICB';
  if (upper.includes('TPB') || upper.includes('TPBANK')) return 'TPB';
  return 'VCB';
};

/**
 * Component Modal thanh toán VietQR động
 * Hỗ trợ Tip, đếm ngược hết hạn QR 10 phút, và phân biệt chế độ Khách (chỉ báo thu ngân đối soát) vs Thu ngân.
 */
const VietQRPaymentModal = ({
  tableNumber = 1,
  orderId = 'HD-0001',
  amount = 0,
  isOpen = false,
  mode = 'pos', // 'customer' | 'pos'
  allowTip = false,
  hideTip = false,
  expiresAt = null,
  title = '',
  contextLabel = '',
  transferContentOverride = '',
  claimButtonLabel = '',
  expiryLabel = '',
  splitLabel = '',
  onNotifyTransfer,
  onClose,
  onSuccess,
}) => {
  const restaurantCtx = (() => {
    try {
      return useRestaurant();
    } catch {
      return null;
    }
  })();
  const restaurantInfo = restaurantCtx?.restaurantInfo || {};

  const [copiedField, setCopiedField] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [qrLoadError, setQrLoadError] = useState(false);
  const [confirmPaid, setConfirmPaid] = useState(false);
  const [customerClaimSent, setCustomerClaimSent] = useState(false);
  const [tipMode, setTipMode] = useState('0'); // '0' | '5' | '10' | 'custom'
  const [customTip, setCustomTip] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(QR_EXPIRE_SECONDS);

  const computeSecondsLeft = () => {
    if (expiresAt) {
      const targetMs = typeof expiresAt === 'number' ? expiresAt : new Date(expiresAt).getTime();
      if (Number.isFinite(targetMs)) {
        return Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
      }
    }
    return QR_EXPIRE_SECONDS;
  };

  useEffect(() => {
    if (isOpen) {
      setConfirmPaid(false);
      setCustomerClaimSent(false);
      setImgLoaded(false);
      setQrLoadError(false);
      setTipMode('0');
      setCustomTip('');
      setSecondsLeft(computeSecondsLeft());
    }
  }, [isOpen, expiresAt]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = event => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKeyDown);
    const timer = window.setInterval(() => {
      if (expiresAt) {
        setSecondsLeft(computeSecondsLeft());
      } else {
        setSecondsLeft(prev => (prev > 0 ? prev - 1 : 0));
      }
    }, 1000);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      window.clearInterval(timer);
    };
  }, [isOpen, onClose, expiresAt]);

  if (!isOpen) return null;

  const baseAmount = Math.max(0, Math.round(Number(amount) || 0));
  const showTipSelector = !hideTip && (allowTip || mode === 'customer');
  const tipAmount = showTipSelector
    ? tipMode === '5'
      ? Math.round(baseAmount * 0.05)
      : tipMode === '10'
      ? Math.round(baseAmount * 0.1)
      : tipMode === 'custom'
      ? Math.max(0, Math.round(Number(customTip) || 0))
      : 0
    : 0;
  const totalPayAmount = baseAmount + tipAmount;

  const formattedAmount = new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(totalPayAmount).replace('₫', 'đ');

  const safeTableNumber = String(tableNumber).padStart(2, '0');
  const safeOrderId = orderId ? String(orderId).replace(/[^a-zA-Z0-9-]/g, '') : `HD-${safeTableNumber}`;
  const transferContent = transferContentOverride || `BAN${safeTableNumber} ${safeOrderId}`;

  const bankLabel = restaurantInfo.bank || 'Vietcombank (VCB)';
  const bankCode = resolveBankCode(bankLabel);
  const accountNumber = restaurantInfo.accountNumber || '9326986694';
  const accountName = restaurantInfo.accountName || 'NGUYEN DANG KHAI';
  const qrUrl = `https://img.vietqr.io/image/${bankCode}-${accountNumber}-compact2.png?amount=${Math.round(totalPayAmount)}&addInfo=${encodeURIComponent(transferContent)}&accountName=${encodeURIComponent(accountName)}`;

  const isExpired = secondsLeft <= 0;
  const minsLeft = Math.floor(secondsLeft / 60);
  const secsLeft = secondsLeft % 60;

  const handleCopy = (text, field) => {
    navigator.clipboard?.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleCustomerClaimTransfer = async () => {
    if (isExpired) return;
    setIsProcessing(true);
    try {
      // TODO(6F): Tích hợp webhook đối soát giao dịch ngân hàng để tự động xác nhận thay vì chỉ báo thu ngân.
      await onNotifyTransfer?.({
        tableNumber,
        orderId: safeOrderId,
        baseAmount,
        tipAmount,
        amount: totalPayAmount,
        transferContent,
        splitLabel,
      });
      setCustomerClaimSent(true);
    } finally {
      setIsProcessing(false);
    }
  };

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
          orderId: safeOrderId,
          amount: totalPayAmount,
          tipAmount,
          paymentMethod: 'vietqr',
          timestamp: new Date(),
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
        {/* Header gradient */}
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 px-6 py-4 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center font-black text-xl shadow-inner">
                <QrCode className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="font-black text-base tracking-wide flex items-center gap-1.5">
                  {title || 'Thanh Toán VietQR'}
                  <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                    {bankCode} 24/7
                  </span>
                </h3>
                <p className="text-xs text-emerald-100">
                  {splitLabel ? `Phần: ${splitLabel}` : 'Quét mã bằng mọi App Ngân hàng & Ví'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Đóng"
              className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-all btn-press"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Nội dung thanh toán */}
        <div className="p-4 sm:p-5 space-y-4 flex-1 min-h-0 overflow-y-auto">
          {/* Card số tiền + đếm ngược hết hạn QR */}
          <div className="bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-200 rounded-2xl p-4 text-center">
            <div className="flex items-center justify-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
              {contextLabel ? (
                <span>{contextLabel}</span>
              ) : (
                <>
                  <span>BÀN SỐ {safeTableNumber}</span>
                  <span>•</span>
                  <span>{safeOrderId}</span>
                </>
              )}
            </div>
            <div className="text-2xl font-black text-orange-600 tracking-tight">
              {formattedAmount}
            </div>
            {tipAmount > 0 && (
              <p className="text-[11px] font-bold text-emerald-700 mt-0.5">
                (Đã gồm tip phục vụ +{new Intl.NumberFormat('vi-VN').format(tipAmount)}đ)
              </p>
            )}
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-bold border border-orange-200">
              <Clock className={`w-3.5 h-3.5 ${secondsLeft < 120 ? 'text-red-600' : 'text-emerald-600'}`} />
              <span className={secondsLeft < 120 ? 'text-red-600' : 'text-gray-700'}>
                {isExpired
                  ? 'Mã QR / giữ chỗ đã hết hạn'
                  : `${expiryLabel || 'QR hết hạn sau'} ${String(minsLeft).padStart(2, '0')}:${String(secsLeft).padStart(2, '0')}`}
              </span>
            </div>
          </div>

          {/* Chọn tiền Tip */}
          {showTipSelector && !customerClaimSent && (
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-3 space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-black text-gray-700">
                <Heart className="w-3.5 h-3.5 text-rose-500" />
                <span>Tiền tip phục vụ (tùy chọn)</span>
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { id: '0', label: '0%' },
                  { id: '5', label: '5%' },
                  { id: '10', label: '10%' },
                  { id: 'custom', label: 'Nhập số' },
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setTipMode(opt.id);
                      setImgLoaded(false);
                    }}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      tipMode === opt.id
                        ? 'bg-orange-500 text-white border-orange-500'
                        : 'bg-white text-gray-700 border-gray-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {tipMode === 'custom' && (
                <input
                  type="number"
                  min="0"
                  step="5000"
                  value={customTip}
                  onChange={e => {
                    setCustomTip(e.target.value);
                    setImgLoaded(false);
                  }}
                  placeholder="Nhập số tiền tip (VNĐ)..."
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-orange-500"
                />
              )}
            </div>
          )}

          {customerClaimSent ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center space-y-2">
              <CheckCircle className="w-10 h-10 text-emerald-600 mx-auto" />
              <h4 className="font-black text-base text-emerald-900">Đã báo thu ngân kiểm tra giao dịch</h4>
              <p className="text-xs text-emerald-800">
                Thu ngân đã nhận thông báo chuyển khoản <b>{formattedAmount}</b> (nội dung <b>{transferContent}</b>) và sẽ xác nhận đóng bàn sau khi đối soát.
              </p>
            </div>
          ) : (
            <>
              {/* Khung hiển thị mã QR VietQR động */}
              <div className="bg-white border-2 border-emerald-500/30 rounded-3xl p-3 shadow-md relative flex flex-col items-center">
                <div className="relative w-60 h-60 max-w-full bg-gray-50 rounded-2xl overflow-hidden flex items-center justify-center border border-gray-100">
                  {isExpired ? (
                    <div className="p-4 text-center space-y-2">
                      <p className="text-xs font-bold text-red-600">Mã QR đã hết hiệu lực sau 10 phút.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setSecondsLeft(QR_EXPIRE_SECONDS);
                          setImgLoaded(false);
                          setQrLoadError(false);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Tạo lại mã QR mới
                      </button>
                    </div>
                  ) : (
                    <>
                      {!imgLoaded && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-50 text-gray-400 gap-2">
                          <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                          <span className="px-3 text-center text-xs font-medium">
                            {qrLoadError ? 'Không tải được mã QR. Vui lòng dùng thông tin chuyển khoản bên dưới.' : 'Đang tạo mã VietQR...'}
                          </span>
                        </div>
                      )}
                      {!qrLoadError && (
                        <img
                          src={qrUrl}
                          alt={`VietQR ${formattedAmount}`}
                          className={`w-full h-full object-contain transition-opacity duration-300 ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
                          onLoad={() => setImgLoaded(true)}
                          onError={() => setQrLoadError(true)}
                          loading="lazy"
                          decoding="async"
                        />
                      )}
                    </>
                  )}
                </div>
                <p className="text-[11px] text-gray-500 font-semibold mt-2 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Tự động điền số tiền & nội dung: {transferContent}</span>
                </p>
              </div>

              {/* Chi tiết tài khoản thụ hưởng */}
              <div className="bg-gray-50 rounded-2xl p-3.5 space-y-2 border border-gray-100 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-gray-400" /> Ngân hàng:
                  </span>
                  <span className="font-extrabold text-gray-800">{bankLabel}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-gray-400" /> Chủ tài khoản:
                  </span>
                  <span className="font-black text-gray-900 tracking-wide">{accountName}</span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-gray-200">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-gray-400" /> Số tài khoản:
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-black text-sm text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      {accountNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(accountNumber, 'stk')}
                      className="p-1 hover:bg-gray-200 rounded text-gray-500 transition-colors"
                      title="Sao chép số tài khoản"
                    >
                      {copiedField === 'stk' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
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
            </>
          )}
        </div>

        {/* Footer actions */}
        {mode === 'pos' && confirmPaid && (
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
          {!customerClaimSent && (
            mode === 'customer' ? (
              <button
                type="button"
                onClick={handleCustomerClaimTransfer}
                disabled={isProcessing || isExpired}
                className="flex-[2] min-h-11 py-3 px-4 rounded-xl text-sm font-black text-[#1F1B16] bg-[var(--brand)] hover:bg-[#D84F08] transition-all btn-press shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <CheckCircle className="w-4 h-4" />
                {isProcessing ? 'Đang báo thu ngân...' : (claimButtonLabel || 'Tôi đã chuyển khoản')}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConfirmPaid}
                disabled={isProcessing || isExpired}
                className="flex-[2] min-h-11 py-3 px-4 rounded-xl text-sm font-black text-[#1F1B16] bg-[var(--brand)] hover:bg-[#D84F08] transition-all btn-press shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <CheckCircle className="w-4 h-4" />
                {isProcessing ? 'Đang xử lý...' : confirmPaid ? 'Xác nhận đã nhận tiền' : 'Đã nhận tiền'}
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};

export default VietQRPaymentModal;
